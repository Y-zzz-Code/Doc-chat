from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
from dotenv import load_dotenv
import pdfplumber
import docx
import io
import os

load_dotenv()

app = FastAPI()

# CORS: set ALLOWED_ORIGINS env var as comma-separated list in production
# e.g. "https://your-app.vercel.app,http://localhost:3000"
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

client = Groq(api_key=os.getenv("GROQ_API_KEY"))

MODEL = "llama-3.3-70b-versatile"

# In-memory document store (resets on server restart)
documents: dict[str, str] = {}


def extract_text(filename: str, content: bytes) -> str:
    name = filename.lower()

    if name.endswith(".pdf"):
        if not content.startswith(b"%PDF"):
            raise HTTPException(
                status_code=400,
                detail="Invalid PDF file. The file does not appear to be a real PDF."
            )
        try:
            with pdfplumber.open(io.BytesIO(content)) as pdf:
                pages_text = [page.extract_text() or "" for page in pdf.pages]
                return "\n".join(pages_text)
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Could not read PDF: {str(e)}. The file may be corrupted, password-protected, or not a valid PDF."
            )

    elif name.endswith(".docx"):
        try:
            doc = docx.Document(io.BytesIO(content))
            return "\n".join(p.text for p in doc.paragraphs)
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Could not read DOCX: {str(e)}. The file may be corrupted."
            )

    elif name.endswith(".txt"):
        try:
            return content.decode("utf-8")
        except UnicodeDecodeError:
            return content.decode("latin-1")

    else:
        raise HTTPException(status_code=400, detail="Unsupported file. Use PDF, DOCX, or TXT.")


@app.post("/upload")
async def upload(file: UploadFile = File(...)):
    content = await file.read()

    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Max size is 10MB.")

    text = extract_text(file.filename, content)

    if not text.strip():
        raise HTTPException(status_code=400, detail="No text could be extracted. It may be a scanned image-only PDF.")

    documents[file.filename] = text
    return {"doc_id": file.filename, "chars": len(text)}


@app.get("/documents")
def list_documents():
    return [{"doc_id": k, "chars": len(v)} for k, v in documents.items()]


@app.delete("/documents/{doc_id}")
def delete_document(doc_id: str):
    if doc_id not in documents:
        raise HTTPException(status_code=404, detail="Document not found")
    del documents[doc_id]
    return {"deleted": doc_id}


class ChatRequest(BaseModel):
    doc_id: str
    question: str
    history: list[dict] = []


@app.post("/chat")
def chat(req: ChatRequest):
    if req.doc_id not in documents:
        raise HTTPException(status_code=404, detail="Document not found")

    doc_text = documents[req.doc_id][:6000]

    system_prompt = (
        "You are a helpful assistant. Answer questions based ONLY on the document provided below.\n"
        "If the answer is not found in the document, clearly say so.\n"
        "Be concise and accurate.\n\n"
        f"=== DOCUMENT: {req.doc_id} ===\n{doc_text}\n=== END OF DOCUMENT ==="
    )

    messages = [{"role": "system", "content": system_prompt}]
    messages += req.history
    messages.append({"role": "user", "content": req.question})

    response = client.chat.completions.create(
        model=MODEL,
        messages=messages,
        max_tokens=1024,
        temperature=0.3,
    )

    answer = response.choices[0].message.content
    return {"answer": answer}
