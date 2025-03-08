import { useState, useEffect } from "react";

export default function TestPage() {
  const [error, setError] = useState<string | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const documentPath = "3/cv_2025-03-08/271_v38_CV.pdf";

  useEffect(() => {
    fetch(`/api/documents?path=${encodeURIComponent(documentPath)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.url) {
          console.log("Received PDF URL:", data.url);
          setPdfUrl(data.url);
        } else {
          setError("No URL received from server");
        }
      })
      .catch((err) => {
        console.error("Error fetching PDF:", err);
        setError("Failed to load PDF");
      });
  }, []);

  return (
    <div style={{ maxWidth: "800px", margin: "50px auto", textAlign: "center" }}>
      <h1>PDF Viewer</h1>
      {error ? (
        <p style={{ color: "red" }}>{error}</p>
      ) : pdfUrl ? (
        <iframe
          src={`/api/documents?path=${encodeURIComponent(documentPath)}`}
          width="100%"
          height="600px"
          style={{ border: "1px solid black" }}
        />
      ) : (
        <p>Loading PDF...</p>
      )}
    </div>
  );
}