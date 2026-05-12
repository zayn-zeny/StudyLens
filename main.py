# main.py

import os
import re
import time
import uuid
import logging
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Tuple, Optional

import numpy as np
from PIL import Image

import pypdfium2 as pdfium
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from paddleocr import PaddleOCR
from docx import Document

import spacy

from transformers import pipeline

from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_google_genai import ChatGoogleGenerativeAI

from sentence_transformers import CrossEncoder

import os
from dotenv import load_dotenv

load_dotenv()

# =========================================================
# CONFIG
# =========================================================

MAX_LONG_EDGE = 1400
UPLOAD_DIR = "uploads"
OUTPUT_DIR = "outputs"

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

CHUNK_SIZE = 600
CHUNK_OVERLAP = 150

EMBED_MODEL = "BAAI/bge-base-en-v1.5"
RERANK_MODEL = "cross-encoder/ms-marco-MiniLM-L-6-v2"

MMR_K = 8
MMR_FETCH_K = 20
RERANK_TOP_N = 4


ENV_FLAGS = {
    "FLAGS_use_mkldnn": "0",
    "FLAGS_use_onednn": "0",
    "FLAGS_pir_mkldnn_pass": "0",
    "FLAGS_enable_mkldnn": "0",
    "PADDLE_DISABLE_MKLDNN": "1",
    "OMP_NUM_THREADS": "4",
    "MKL_NUM_THREADS": "4",
}


# =========================================================
# FASTAPI APP
# =========================================================

app = FastAPI(
    title="OCR + RAG Backend",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# STARTUP
# =========================================================

print("\nLoading models...\n")

os.environ.update(ENV_FLAGS)

for name in ("ppocr", "paddlex", "PIL"):
    logging.getLogger(name).setLevel(logging.ERROR)


# OCR
ocr = PaddleOCR(
    lang="en",
    device="cpu",
    enable_mkldnn=False,
    det_db_thresh=0.3,
    det_db_box_thresh=0.5,
    rec_batch_num=6,
    det_limit_side_len=960,
    use_angle_cls=False,
)

# NLP
nlp = spacy.load("en_core_web_sm")

# Grammar correction
grammar_corrector = pipeline(
    "text2text-generation",
    model="vennify/t5-base-grammar-correction"
)

# Embeddings
embeddings = HuggingFaceEmbeddings(
    model_name=EMBED_MODEL,
    model_kwargs={"device": "cpu"},
    encode_kwargs={"normalize_embeddings": True},
)

# Reranker
reranker = CrossEncoder(RERANK_MODEL)

# Gemini LLM
llm = ChatGoogleGenerativeAI(
    model="gemini-2.5-flash",
    temperature=0.2,
    google_api_key=GOOGLE_API_KEY,
)

print("All models loaded successfully.\n")


# =========================================================
# GLOBAL VECTOR DB
# =========================================================

vector_db = None
documents: Dict[str, Dict[str, Any]] = {}
vector_dbs: Dict[str, Any] = {}


# =========================================================
# REQUEST MODELS
# =========================================================

class AskRequest(BaseModel):
    question: str


class GenerateQARequest(BaseModel):
    topic: Optional[str] = None


class TranslateRequest(BaseModel):
    doc_id: str
    target_language: str


class SummarizeRequest(BaseModel):
    doc_id: str


class AskDocRequest(BaseModel):
    doc_id: str
    question: str
    history: List[Dict[str, str]] = []


class UpdateTextRequest(BaseModel):
    text: str


# =========================================================
# OCR FUNCTIONS
# =========================================================

def preprocess_image(img: Image.Image) -> np.ndarray:
    img = img.convert("RGB")

    w, h = img.size
    long_edge = max(w, h)

    if long_edge > MAX_LONG_EDGE:
        scale = MAX_LONG_EDGE / long_edge
        img = img.resize(
            (int(w * scale), int(h * scale)),
            Image.Resampling.LANCZOS
        )

    return np.array(img)


def preprocess(path: str) -> np.ndarray:
    return preprocess_image(Image.open(path))


def parse_results(results: list) -> Tuple[List[str], List[Tuple]]:
    lines = []
    regions = []

    if not results:
        return lines, regions

    res = results[0]

    if isinstance(res, dict):

        items = zip(
            res.get("rec_texts", []),
            res.get("rec_scores", []),
            res.get("dt_polys", []),
        )

        for txt, score, bbox in items:
            if txt.strip():
                lines.append(txt)
                regions.append((bbox, txt, score))

    elif isinstance(res, list):

        for item in res:
            if len(item) == 2:
                bbox, (txt, score) = item

                if txt.strip():
                    lines.append(txt)
                    regions.append((bbox, txt, score))

    return lines, regions


def save_docx(lines: List[str], filename: str):
    doc = Document()

    doc.add_heading("OCR Extracted Text", level=1)

    for line in lines:
        line = line.strip()

        if line:
            doc.add_paragraph(line)

    doc.save(filename)


def reconstruct_sentences(text: List[str]) -> str:

    joined = " ".join(text)

    doc = nlp(joined)

    sentences = [sent.text.strip() for sent in doc.sents]

    return " ".join(sentences)


def grammar_correction(text: str) -> str:

    result = grammar_corrector(
        f"grammar: {text}",
        max_length=512
    )

    return result[0]["generated_text"]


def load_pdf_images(path: str) -> List[Image.Image]:
    pdf = pdfium.PdfDocument(path)
    images: List[Image.Image] = []
    for i in range(len(pdf)):
        page = pdf[i]
        bitmap = page.render(scale=2)
        images.append(bitmap.to_pil())
    return images


def build_tokens(lines_with_scores: List[Tuple[str, float]]) -> List[Dict[str, Any]]:
    tokens: List[Dict[str, Any]] = []
    for line, score in lines_with_scores:
        for token in re.findall(r"\S+|\s+", line):
            if token.isspace():
                tokens.append({"text": token, "confidence": None})
            else:
                tokens.append({"text": token, "confidence": round(score * 100, 2)})
        tokens.append({"text": "\n", "confidence": None})
    if tokens and tokens[-1]["text"] == "\n":
        tokens.pop()
    return tokens


def build_tokens_from_text(text: str) -> List[Dict[str, Any]]:
    tokens: List[Dict[str, Any]] = []
    for token in re.findall(r"\S+|\s+", text):
        if token.isspace():
            tokens.append({"text": token, "confidence": None})
        else:
            tokens.append({"text": token, "confidence": 100.0})
    return tokens


def build_confidence_chart(regions: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [
        {
            "label": region["label"],
            "confidence": round(region["score"] * 100, 2),
        }
        for region in regions
    ]


def build_snippet(text: str, query: str, length: int = 120) -> str:
    idx = text.lower().find(query.lower())
    if idx == -1:
        return text[:length]
    start = max(idx - 30, 0)
    end = min(idx + length, len(text))
    return text[start:end]


def run_htr_pipeline(file_path: str) -> Dict[str, Any]:
    suffix = Path(file_path).suffix.lower()
    if suffix == ".pdf":
        images = load_pdf_images(file_path)
    else:
        images = [Image.open(file_path)]

    all_lines: List[str] = []
    regions_with_meta: List[Dict[str, Any]] = []

    for page_index, image in enumerate(images, start=1):
        img_np = preprocess_image(image)
        results = list(ocr.predict(img_np))
        lines, regions = parse_results(results)
        all_lines.extend(lines)

        page_region_count = 0
        for bbox, txt, score in regions:
            page_region_count += 1
            regions_with_meta.append(
                {
                    "page": page_index,
                    "label": f"Page {page_index} · Region {page_region_count}",
                    "text": txt,
                    "score": float(score),
                    "bbox": bbox,
                }
            )

    text = "\n".join(all_lines).strip()
    lines_with_scores = [(r["text"], r["score"]) for r in regions_with_meta]
    tokens = build_tokens(lines_with_scores)
    scores = [r["score"] for r in regions_with_meta]
    overall_confidence = round(sum(scores) / len(scores) * 100, 2) if scores else 0.0

    return {
        "text": text,
        "lines": all_lines,
        "tokens": tokens,
        "overall_confidence": overall_confidence,
        "confidence_by_region": build_confidence_chart(regions_with_meta),
        "page_count": len(images),
    }


# =========================================================
# RAG FUNCTIONS
# =========================================================

def build_chunks(text: str):

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=CHUNK_SIZE,
        chunk_overlap=CHUNK_OVERLAP,
        separators=["\n\n", "\n", ". ", "? ", "! ", " "],
        length_function=len,
        add_start_index=True,
    )

    return splitter.create_documents([text])


def build_vectorstore(text: str):

    docs = build_chunks(text)

    db = FAISS.from_documents(docs, embeddings)

    return db


def rerank_docs(query, docs):

    if not docs:
        return docs

    pairs = [(query, doc.page_content) for doc in docs]

    scores = reranker.predict(pairs)

    ranked = sorted(
        zip(docs, scores),
        key=lambda x: x[1],
        reverse=True
    )

    return [doc for doc, _ in ranked[:RERANK_TOP_N]]


# =========================================================
# API ROUTES
# =========================================================

@app.get("/")
def root():
    return {
        "message": "OCR + RAG Backend Running"
    }


# =========================================================
# OCR ENDPOINT
# =========================================================

@app.post("/ocr")
async def run_ocr(file: UploadFile = File(...)):

    global vector_db

    try:

        start = time.perf_counter()

        if not file.filename:
            raise HTTPException(
                status_code=400,
                detail="Invalid filename"
            )

        file_path = os.path.join(
            UPLOAD_DIR,
            file.filename
        )

        with open(file_path, "wb") as f:
            f.write(await file.read())

        img_np = preprocess(file_path)

        results = list(ocr.predict(img_np))

        lines, regions = parse_results(results)

        reconstructed = reconstruct_sentences(lines)

        corrected_text = grammar_correction(reconstructed)

        # Save TXT
        txt_path = os.path.join(
            OUTPUT_DIR,
            "output.txt"
        )

        with open(txt_path, "w", encoding="utf-8") as f:
            f.write(corrected_text)

        # Save DOCX
        docx_path = os.path.join(
            OUTPUT_DIR,
            "output.docx"
        )

        save_docx(
            corrected_text.split(". "),
            docx_path
        )

        # Build Vector DB
        vector_db = build_vectorstore(corrected_text)

        end = time.perf_counter()

        return JSONResponse({
            "status": "success",
            "text": corrected_text,
            "lines_detected": len(lines),
            "processing_time": round(end - start, 2),
            "docx_file": docx_path
        })

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# =========================================================
# API ROUTES (NEW)
# =========================================================

@app.post("/api/upload")
async def upload_document(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Invalid filename")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large (max 10MB)")

    doc_id = str(uuid.uuid4())
    created_at = datetime.utcnow().isoformat() + "Z"
    safe_name = f"{doc_id}_{Path(file.filename).name}"
    file_path = os.path.join(UPLOAD_DIR, safe_name)

    with open(file_path, "wb") as f:
        f.write(content)

    documents[doc_id] = {
        "id": doc_id,
        "title": Path(file.filename).stem,
        "filename": file.filename,
        "created_at": created_at,
        "updated_at": created_at,
        "status": "processing",
        "progress": 10,
        "step": 0,
        "page_count": 0,
        "text": "",
        "tokens": [],
        "overall_confidence": 0.0,
        "confidence_by_region": [],
        "file_path": file_path,
    }

    try:
        documents[doc_id]["step"] = 2
        documents[doc_id]["progress"] = 55

        pipeline = run_htr_pipeline(file_path)
        doc_text = pipeline["text"]
        documents[doc_id].update(
            {
                "text": doc_text,
                "tokens": pipeline["tokens"],
                "overall_confidence": pipeline["overall_confidence"],
                "confidence_by_region": pipeline["confidence_by_region"],
                "page_count": pipeline["page_count"],
                "status": "done",
                "progress": 100,
                "step": 4,
                "updated_at": datetime.utcnow().isoformat() + "Z",
            }
        )

        if doc_text:
            vector_dbs[doc_id] = build_vectorstore(doc_text)
        else:
            vector_dbs[doc_id] = None

        return JSONResponse({"id": doc_id, "status": documents[doc_id]["status"]})
    except Exception as e:
        documents[doc_id]["status"] = "error"
        documents[doc_id]["progress"] = 100
        documents[doc_id]["step"] = 2
        documents[doc_id]["updated_at"] = datetime.utcnow().isoformat() + "Z"
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/status/{doc_id}")
async def get_status(doc_id: str):
    doc = documents.get(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return JSONResponse(
        {
            "status": doc["status"],
            "progress": doc["progress"],
            "step": doc["step"],
        }
    )


@app.get("/api/docs")
async def get_docs():
    return JSONResponse(
        [
            {
                "id": doc["id"],
                "title": doc["title"],
                "created_at": doc["created_at"],
                "page_count": doc["page_count"],
                "status": doc["status"],
            }
            for doc in documents.values()
        ]
    )


@app.get("/api/doc/{doc_id}")
async def get_doc(doc_id: str):
    doc = documents.get(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return JSONResponse(
        {
            "id": doc["id"],
            "title": doc["title"],
            "created_at": doc["created_at"],
            "updated_at": doc["updated_at"],
            "status": doc["status"],
            "page_count": doc["page_count"],
            "text": doc["text"],
            "tokens": doc["tokens"],
            "overall_confidence": doc["overall_confidence"],
            "confidence_by_region": doc["confidence_by_region"],
        }
    )


@app.patch("/api/doc/{doc_id}/text")
async def update_doc_text(doc_id: str, request: UpdateTextRequest):
    doc = documents.get(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    text = request.text.strip()
    doc["text"] = text
    doc["tokens"] = build_tokens_from_text(text)
    doc["overall_confidence"] = 100.0
    doc["updated_at"] = datetime.utcnow().isoformat() + "Z"
    vector_dbs[doc_id] = build_vectorstore(text) if text else None
    return JSONResponse({"status": "ok"})


@app.post("/api/translate")
async def translate_document(request: TranslateRequest):
    doc = documents.get(request.doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not doc["text"]:
        raise HTTPException(status_code=400, detail="Document text is empty")

    prompt = f"""
Translate the following text into {request.target_language}.
Return only the translated text.

TEXT:
{doc["text"]}
"""
    result = llm.invoke(prompt)
    return JSONResponse(
        {"language": request.target_language, "text": result.content.strip()}
    )


@app.post("/api/summarize")
async def summarize_document(request: SummarizeRequest):
    doc = documents.get(request.doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if not doc["text"]:
        raise HTTPException(status_code=400, detail="Document text is empty")

    prompt = f"""
Summarize the following text into 4-6 concise bullet points.
Return the bullets only.

TEXT:
{doc["text"]}
"""
    result = llm.invoke(prompt)
    raw = result.content.strip()
    bullets = []
    for line in raw.splitlines():
        cleaned = line.strip().lstrip("-•").strip()
        if cleaned:
            bullets.append(cleaned)
    return JSONResponse({"summary": bullets})


@app.post("/api/ask")
async def ask_document(request: AskDocRequest):
    if request.doc_id == "all":
        docs_text = "\n\n".join(
            doc["text"] for doc in documents.values() if doc["text"]
        )
        if not docs_text:
            raise HTTPException(status_code=400, detail="No documents available")
        context = docs_text
        reranked_docs = []
    else:
        doc = documents.get(request.doc_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found")
        if not doc["text"]:
            raise HTTPException(status_code=400, detail="Document text is empty")

        db = vector_dbs.get(request.doc_id)
        if db is None:
            raise HTTPException(status_code=400, detail="Document index is empty")

        retriever = db.as_retriever(
            search_type="mmr",
            search_kwargs={
                "k": MMR_K,
                "fetch_k": MMR_FETCH_K,
                "lambda_mult": 0.6,
            },
        )
        raw_docs = retriever.invoke(request.question)
        reranked_docs = rerank_docs(request.question, raw_docs)
        context = "\n\n".join([doc.page_content for doc in reranked_docs])

    history_lines = []
    for item in request.history:
        user_text = item.get("question") or item.get("user") or ""
        assistant_text = item.get("answer") or item.get("assistant") or ""
        if user_text:
            history_lines.append(f"User: {user_text}")
        if assistant_text:
            history_lines.append(f"Assistant: {assistant_text}")

    history_block = "\n".join(history_lines)

    prompt = f"""
You are a helpful academic assistant.

CONTEXT:
{context}

HISTORY:
{history_block}

QUESTION:
{request.question}

RULES:
- Answer only from the context if possible
- If not in context, clearly mention it
- If you use the context, start the answer with "According to your notes,"
- Keep the answer concise
"""
    response = llm.invoke(prompt)
    answer = response.content.strip()
    if context.strip() and not answer.lower().startswith("according to your notes"):
        answer = f"According to your notes, {answer}"

    return JSONResponse(
        {
            "question": request.question,
            "answer": answer,
            "sources": [doc.page_content[:200] for doc in reranked_docs],
        }
    )


@app.get("/api/search")
async def search_documents(q: str = Query(..., min_length=1)):
    results = []
    for doc in documents.values():
        text = doc["text"]
        if text and q.lower() in text.lower():
            results.append(
                {
                    "id": doc["id"],
                    "title": doc["title"],
                    "snippet": build_snippet(text, q),
                    "status": doc["status"],
                }
            )
    return JSONResponse({"query": q, "results": results})


@app.post("/api/doc/{doc_id}/retry")
async def retry_document(doc_id: str):
    doc = documents.get(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    file_path = doc.get("file_path")
    if not file_path or not os.path.exists(file_path):
        raise HTTPException(status_code=400, detail="Original file not available")

    try:
        doc["status"] = "processing"
        doc["progress"] = 55
        doc["step"] = 2
        pipeline = run_htr_pipeline(file_path)
        doc_text = pipeline["text"]
        doc.update(
            {
                "text": doc_text,
                "tokens": pipeline["tokens"],
                "overall_confidence": pipeline["overall_confidence"],
                "confidence_by_region": pipeline["confidence_by_region"],
                "page_count": pipeline["page_count"],
                "status": "done",
                "progress": 100,
                "step": 4,
                "updated_at": datetime.utcnow().isoformat() + "Z",
            }
        )
        vector_dbs[doc_id] = build_vectorstore(doc_text) if doc_text else None
        return JSONResponse({"id": doc_id, "status": doc["status"]})
    except Exception as e:
        doc["status"] = "error"
        doc["updated_at"] = datetime.utcnow().isoformat() + "Z"
        raise HTTPException(status_code=500, detail=str(e))


# =========================================================
# ASK QUESTION ENDPOINT
# =========================================================

@app.post("/ask")
async def ask_question(request: AskRequest):

    global vector_db

    if vector_db is None:
        raise HTTPException(
            status_code=400,
            detail="Please run OCR first."
        )

    try:

        retriever = vector_db.as_retriever(
            search_type="mmr",
            search_kwargs={
                "k": MMR_K,
                "fetch_k": MMR_FETCH_K,
                "lambda_mult": 0.6,
            },
        )

        raw_docs = retriever.invoke(request.question)

        reranked_docs = rerank_docs(
            request.question,
            raw_docs
        )

        context = "\n\n".join(
            [doc.page_content for doc in reranked_docs]
        )

        prompt = f"""
You are an academic assistant.

CONTEXT:
{context}

QUESTION:
{request.question}

RULES:
- Answer only from context if possible
- If not in context, clearly mention it
- Keep answer concise
"""

        response = llm.invoke(prompt)

        return JSONResponse({
            "question": request.question,
            "answer": response.content,
            "sources": [
                doc.page_content[:200]
                for doc in reranked_docs
            ]
        })

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# =========================================================
# GENERATE EXAM QUESTIONS
# =========================================================

@app.post("/generate-questions")
async def generate_questions():

    global vector_db

    if vector_db is None:
        raise HTTPException(
            status_code=400,
            detail="Please run OCR first."
        )

    try:

        retriever = vector_db.as_retriever(
            search_type="mmr",
            search_kwargs={
                "k": 8,
                "fetch_k": 20,
                "lambda_mult": 0.7,
            },
        )

        docs = retriever.invoke(
            "important exam topics"
        )

        context = "\n\n".join(
            [doc.page_content for doc in docs]
        )

        prompt = f"""
You are a university professor.

Generate 6 exam-style questions from the notes below.

NOTES:
{context}

Requirements:
- 2 Easy
- 3 Medium
- 1 Hard
- Include conceptual and application questions
"""

        result = llm.invoke(prompt)

        return JSONResponse({
            "questions": result.content
        })

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


# =========================================================
# RUN
# =========================================================

"""
Run Server:

uvicorn main:app --reload

Swagger Docs:

http://127.0.0.1:8000/docs
"""
