import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "http://localhost:5000",
});

const getErrorMessage = (error) => {
  if (error?.response?.data?.detail) {
    return error.response.data.detail;
  }
  return error?.message ?? "Network error";
};

const request = async (promise) => {
  try {
    const { data } = await promise;
    return data;
  } catch (error) {
    throw new Error(getErrorMessage(error));
  }
};

export const uploadDocument = async (formData, onProgress) => {
  return request(
    api.post("/api/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (!onProgress || !event.total) return;
        const percentage = Math.round((event.loaded * 100) / event.total);
        onProgress(percentage);
      },
    })
  );
};

export const getDocStatus = async (id) => {
  return request(api.get(`/api/status/${id}`));
};

export const getDocument = async (id) => {
  return request(api.get(`/api/doc/${id}`));
};

export const getAllDocs = async () => {
  return request(api.get("/api/docs"));
};

export const updateDocText = async (id, text) => {
  return request(api.patch(`/api/doc/${id}/text`, { text }));
};

export const translateDocument = async (id, targetLang) => {
  return request(
    api.post("/api/translate", { doc_id: id, target_language: targetLang })
  );
};

export const summarizeDocument = async (id) => {
  return request(api.post("/api/summarize", { doc_id: id }));
};

export const askQuestion = async (id, question, history) => {
  return request(
    api.post("/api/ask", { doc_id: id, question, history: history ?? [] })
  );
};

export const searchDocuments = async (query) => {
  return request(api.get("/api/search", { params: { q: query } }));
};

export const retryDocument = async (id) => {
  return request(api.post(`/api/doc/${id}/retry`));
};
