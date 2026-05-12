import { useCallback, useEffect, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useNavigate } from "react-router-dom";
import { uploadDocument } from "../services/api";
import { useNotes } from "../context/NotesContext";
import { useToast } from "../hooks/useToast";

const maxSize = 10 * 1024 * 1024;

export default function UploadZone() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const { refreshNotes } = useNotes();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const onDrop = useCallback((acceptedFiles) => {
    const selected = acceptedFiles?.[0] ?? null;
    setFile(selected);
  }, []);

  const onDropRejected = useCallback(
    (rejections) => {
      const firstError = rejections?.[0]?.errors?.[0]?.message;
      addToast(firstError ?? "File not accepted.", "error");
    },
    [addToast]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDropRejected,
    accept: {
      "image/*": [".png", ".jpg", ".jpeg"],
      "application/pdf": [".pdf"],
    },
    maxSize,
    multiple: false,
  });

  useEffect(() => {
    if (!file || !file.type.startsWith("image/")) {
      setPreview("");
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const fileMeta = useMemo(() => {
    if (!file) return null;
    return {
      name: file.name,
      size: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
      type: file.type || "Document",
    };
  }, [file]);

  const handleUpload = async () => {
    if (!file) {
      addToast("Select a file to upload.", "error");
      return;
    }
    setIsUploading(true);
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const data = await uploadDocument(formData, setProgress);
      addToast("Upload complete.", "success");
      await refreshNotes();
      navigate(`/doc/${data.id}`);
    } catch (error) {
      addToast(error.message, "error");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="rounded-3xl border border-ink/10 bg-white p-8 shadow-soft">
      <h2 className="text-2xl font-semibold text-ink">
        Upload handwritten notes
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        Drag and drop a JPG, PNG, or PDF (max 10MB) to start digitizing.
      </p>

      <div
        {...getRootProps()}
        className={`mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition ${
          isDragActive
            ? "border-accent bg-amber-50"
            : "border-slate-200 bg-slate-50"
        }`}
      >
        <input {...getInputProps()} />
        <p className="text-sm font-semibold text-slate-700">
          {isDragActive ? "Drop it here" : "Drag & drop or click to browse"}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Accepted: JPG, PNG, PDF
        </p>
      </div>

      {fileMeta ? (
        <div className="mt-6 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[120px_1fr]">
          {preview ? (
            <img
              src={preview}
              alt="Preview"
              className="h-24 w-24 rounded-xl object-cover"
            />
          ) : (
            <div className="flex h-24 w-24 items-center justify-center rounded-xl bg-ink text-xs font-semibold text-white">
              PDF
            </div>
          )}
          <div className="space-y-1 text-sm text-slate-700">
            <p className="font-semibold text-slate-900">{fileMeta.name}</p>
            <p>{fileMeta.type}</p>
            <p>{fileMeta.size}</p>
          </div>
        </div>
      ) : null}

      {isUploading ? (
        <div className="mt-6">
          <div className="h-2 w-full rounded-full bg-slate-200">
            <div
              className="h-2 rounded-full bg-accent transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Uploading... {progress}%
          </p>
        </div>
      ) : null}

      <button
        type="button"
        className="mt-6 inline-flex items-center justify-center rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white transition hover:bg-ink/90"
        onClick={handleUpload}
        disabled={isUploading}
      >
        {isUploading ? "Processing..." : "Upload & Digitize"}
      </button>
    </div>
  );
}
