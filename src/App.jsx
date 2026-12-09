
import { useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import "./App.css";

const MAX_IMAGES = 50;

const QUALITY_OPTIONS = {
  low: 0.55,
  medium: 0.75,
  high: 0.92,
};

function App() {
  const [images, setImages] = useState([]);
  const [pageSize, setPageSize] = useState("a4");
  const [orientation, setOrientation] = useState("portrait");
  const [quality, setQuality] = useState("high");
  const [fileName, setFileName] = useState("Img2PDF");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  const draggedIndex = useRef(null);
  const imagesRef = useRef([]);

  imagesRef.current = images;

  // Clean up image preview URLs.
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) => {
        URL.revokeObjectURL(image.url);
      });
    };
  }, []);

  // Upload images.
  const handleUpload = (files) => {
    const selectedFiles = Array.from(files || []);

    const validFiles = selectedFiles.filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type)
    );

    const invalidCount = selectedFiles.length - validFiles.length;

    if (!selectedFiles.length) return;

    if (!validFiles.length) {
      setMessage("Please select JPG, PNG or WEBP images.");
      return;
    }

    if (images.length + validFiles.length > MAX_IMAGES) {
      setMessage(`Maximum ${MAX_IMAGES} images are allowed.`);
      return;
    }

    const newImages = validFiles.map((file) => ({
      id: crypto.randomUUID(),
      file,
      url: URL.createObjectURL(file),
    }));

    setImages((previous) => [...previous, ...newImages]);

    setMessage(
      invalidCount
        ? `${validFiles.length} images added. ${invalidCount} unsupported files skipped.`
        : `${validFiles.length} images added successfully.`
    );
  };

  // Remove one image.
  const removeImage = (id) => {
    setImages((previous) => {
      const selected = previous.find((image) => image.id === id);

      if (selected) {
        URL.revokeObjectURL(selected.url);
      }

      return previous.filter((image) => image.id !== id);
    });

    setMessage("Image removed.");
  };

  // Clear all images.
  const clearAllImages = () => {
    images.forEach((image) => URL.revokeObjectURL(image.url));

    setImages([]);
    setProgress(0);
    setMessage("All images cleared.");
  };

  // Move images up and down.
  const moveImage = (index, direction) => {
    setImages((previous) => {
      const updated = [...previous];
      const nextIndex = index + direction;

      if (nextIndex < 0 || nextIndex >= updated.length) {
        return previous;
      }

      [updated[index], updated[nextIndex]] = [
        updated[nextIndex],
        updated[index],
      ];

      return updated;
    });
  };

  // Drag-and-drop image reordering.
  const handleCardDrop = (targetIndex) => {
    const sourceIndex = draggedIndex.current;
    draggedIndex.current = null;

    if (
      sourceIndex === null ||
      sourceIndex === targetIndex ||
      sourceIndex < 0
    ) {
      return;
    }

    setImages((previous) => {
      const updated = [...previous];
      const [movedImage] = updated.splice(sourceIndex, 1);

      updated.splice(targetIndex, 0, movedImage);

      return updated;
    });
  };

  // Convert image to JPEG using selected quality.
  const convertImage = (file) => {
    return new Promise((resolve, reject) => {
      const image = new Image();
      const objectUrl = URL.createObjectURL(file);

      image.onload = () => {
        try {
          const canvas = document.createElement("canvas");

          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;

          const context = canvas.getContext("2d");

          if (!context) {
            throw new Error("Canvas is not supported.");
          }

          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);

          context.drawImage(image, 0, 0);

          const data = canvas.toDataURL(
            "image/jpeg",
            QUALITY_OPTIONS[quality]
          );

          URL.revokeObjectURL(objectUrl);
          resolve(data);
        } catch (error) {
          URL.revokeObjectURL(objectUrl);
          reject(error);
        }
      };

      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(`Unable to read ${file.name}.`));
      };

      image.src = objectUrl;
    });
  };

  // Sanitize the PDF filename.
  const getSafeFileName = () => {
    const cleanedName = fileName
      .trim()
      .replace(/\.pdf$/i, "")
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
      .replace(/\s+/g, " ");

    return cleanedName || "Img2PDF";
  };

  // Generate PDF with progress tracking.
  const generatePDF = async () => {
    if (images.length === 0) {
      setMessage("Please upload images first.");
      return;
    }

    setLoading(true);
    setProgress(0);
    setMessage("Preparing your PDF...");

    try {
      const pdf = new jsPDF({
        orientation,
        unit: "mm",
        format: pageSize,
        compress: true,
      });

      for (let i = 0; i < images.length; i++) {
        const data = await convertImage(images[i].file);

        const properties = pdf.getImageProperties(data);

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        const margin = 10;

        const maxWidth = pageWidth - margin * 2;
        const maxHeight = pageHeight - margin * 2;

        const ratio = Math.min(
          maxWidth / properties.width,
          maxHeight / properties.height
        );

        const width = properties.width * ratio;
        const height = properties.height * ratio;

        const x = (pageWidth - width) / 2;
        const y = (pageHeight - height) / 2;

        if (i > 0) {
          pdf.addPage();
        }

        pdf.addImage(data, "JPEG", x, y, width, height);

        const completed = Math.round(
          ((i + 1) / images.length) * 100
        );

        setProgress(completed);
        setMessage(
          `Processing image ${i + 1} of ${images.length}...`
        );
      }

      pdf.save(`${getSafeFileName()}.pdf`);

      setProgress(100);
      setMessage("Your PDF is ready and downloaded!");
    } catch (error) {
      console.error("PDF Error:", error);

      setMessage(
        error.message || "Something went wrong while creating the PDF."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app" id="home">

      {/* HEADER */}
      <header className="header">
        <a href="#home" className="logo">
          Img<span>2</span>PDF
        </a>

        <nav>
          <a href="#home">Home</a>
          <a href="#converter">Converter</a>
          <a href="#about">About</a>
        </nav>

        <a href="#converter" className="header-btn">
          Get Started ↗
        </a>
      </header>

      <main>

        {/* HERO */}
        <section className="hero">
          <span className="hero-tag">
            ✦ FREE ONLINE PDF CONVERTER
          </span>

          <h1>
            Convert Images Into
            <br />
            <span>PDF</span> Instantly.
          </h1>

          <p>
            Turn multiple JPG, PNG and WEBP images into one
            clean PDF. Arrange your pages, customize your
            settings and download.
          </p>

          <a href="#converter" className="hero-link">
            Start converting ↓
          </a>
        </section>

        {/* CONVERTER */}
        <section className="converter" id="converter">

          {/* UPLOAD AREA */}
          <div
            className="upload-area"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleUpload(e.dataTransfer.files);
            }}
          >
            <div className="upload-icon">↑</div>

            <h2>Upload your images</h2>

            <p>
              Drag and drop images here, or browse your computer.
            </p>

            <label className="upload-btn">
              Browse images

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                disabled={loading}
                onChange={(e) => {
                  handleUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>

            <small>
              JPG, PNG and WEBP · Up to 50 images
            </small>
          </div>

          {message && (
            <p className="message" role="status">
              {message}
            </p>
          )}

          {/* IMAGE PREVIEW */}
          {images.length > 0 && (
            <div className="preview-section">

              <div className="preview-heading">
                <div>
                  <h2>Your images</h2>
                  <p>Drag cards to change their order.</p>
                </div>

                <div className="preview-heading-actions">
                  <span className="image-count">
                    {images.length} / {MAX_IMAGES} images
                  </span>

                  <button
                    className="clear-btn"
                    type="button"
                    onClick={clearAllImages}
                    disabled={loading}
                  >
                    Clear all
                  </button>
                </div>
              </div>

              <div className="image-grid">
                {images.map((image, index) => (
                  <article
                    className="image-card"
                    key={image.id}
                    draggable={!loading}
                    onDragStart={() => {
                      draggedIndex.current = index;
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleCardDrop(index);
                    }}
                    onDragEnd={() => {
                      draggedIndex.current = null;
                    }}
                  >
                    <div className="image-number">
                      PAGE {index + 1}
                    </div>

                    <img
                      src={image.url}
                      alt={image.file.name}
                    />

                    <div className="image-info">
                      <p title={image.file.name}>
                        {image.file.name}
                      </p>

                      <span>
                        {(image.file.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                    </div>

                    <div className="image-actions">
                      <button
                        type="button"
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0 || loading}
                        title="Move up"
                      >
                        ↑
                      </button>

                      <button
                        type="button"
                        onClick={() => moveImage(index, 1)}
                        disabled={index === images.length - 1 || loading}
                        title="Move down"
                      >
                        ↓
                      </button>

                      <button
                        type="button"
                        className="remove-btn"
                        onClick={() => removeImage(image.id)}
                        disabled={loading}
                        title="Remove image"
                      >
                        ×
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {/* PDF SETTINGS */}
              <section className="settings-panel">

                <div className="settings-heading">
                  <h2>PDF settings</h2>
                  <p>Make your PDF exactly how you want it.</p>
                </div>

                <div className="settings-grid">

                  {/* CUSTOM FILE NAME */}
                  <div className="setting-field">
                    <label htmlFor="fileName">
                      PDF file name
                    </label>

                    <input
                      id="fileName"
                      type="text"
                      value={fileName}
                      maxLength={80}
                      placeholder="Enter file name"
                      disabled={loading}
                      onChange={(e) => setFileName(e.target.value)}
                    />

                    <small>
                      .pdf will be added automatically
                    </small>
                  </div>

                  {/* PAGE SIZE */}
                  <div className="setting-field">
                    <label htmlFor="pageSize">
                      Page size
                    </label>

                    <select
                      id="pageSize"
                      value={pageSize}
                      disabled={loading}
                      onChange={(e) => setPageSize(e.target.value)}
                    >
                      <option value="a4">A4</option>
                      <option value="letter">Letter</option>
                    </select>
                  </div>

                  {/* ORIENTATION */}
                  <div className="setting-field">
                    <label htmlFor="orientation">
                      Orientation
                    </label>

                    <select
                      id="orientation"
                      value={orientation}
                      disabled={loading}
                      onChange={(e) => setOrientation(e.target.value)}
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </div>

                  {/* IMAGE QUALITY */}
                  <div className="setting-field">
                    <label htmlFor="quality">
                      Image quality
                    </label>

                    <select
                      id="quality"
                      value={quality}
                      disabled={loading}
                      onChange={(e) => setQuality(e.target.value)}
                    >
                      <option value="low">
                        Low — smaller file
                      </option>

                      <option value="medium">
                        Medium — balanced
                      </option>

                      <option value="high">
                        High — best quality
                      </option>
                    </select>
                  </div>

                </div>

                {/* PROGRESS BAR */}
                {loading && (
                  <div className="progress-wrap">
                    <div className="progress-label">
                      <span>Creating your PDF</span>
                      <strong>{progress}%</strong>
                    </div>

                    <div
                      className="progress-track"
                      role="progressbar"
                      aria-valuemin="0"
                      aria-valuemax="100"
                      aria-valuenow={progress}
                    >
                      <div
                        className="progress-fill"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* CONVERT BUTTON */}
                <button
                  className="convert-btn"
                  type="button"
                  onClick={generatePDF}
                  disabled={loading || images.length === 0}
                >
                  {loading
                    ? `Converting... ${progress}%`
                    : "Convert & Download PDF ↓"}
                </button>

              </section>
            </div>
          )}
        </section>

        {/* FEATURES */}
        <section className="features" id="about">
          <span className="section-eyebrow">
            MADE TO KEEP IT SIMPLE
          </span>

          <h2>Why choose Img2PDF?</h2>

          <div className="feature-grid">
            <article>
              <span>⚡</span>
              <h3>Quick conversion</h3>
              <p>
                Combine multiple images into a PDF in a few clicks.
              </p>
            </article>

            <article>
              <span>🔒</span>
              <h3>Privacy first</h3>
              <p>
                Your images are processed locally in your browser.
              </p>
            </article>

            <article>
              <span>✦</span>
              <h3>Full control</h3>
              <p>
                Choose page order, size, orientation, quality and name.
              </p>
            </article>
          </div>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="footer">
        <h3>Img2PDF</h3>
        <p>From pixels to pages.</p>
        <small>© 2026 Img2PDF. All rights reserved.</small>
      </footer>

    </div>
  );
}

export default App;
