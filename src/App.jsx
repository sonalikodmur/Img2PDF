import { useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import "./App.css";

function App() {
  const [orientation, setOrientation] = useState("portrait");
  const [images, setImages] = useState([]);
  const [pageSize, setPageSize] = useState("a4");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const imagesRef = useRef([]);

  imagesRef.current = images;

  // Clean up preview URLs when the app closes
  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) => {
        URL.revokeObjectURL(image.url);
      });
    };
  }, []);

  // Upload images
  const handleUpload = (files) => {
    const selectedFiles = Array.from(files);

    const validFiles = selectedFiles.filter((file) =>
      ["image/jpeg", "image/png", "image/webp"].includes(file.type)
    );

    if (validFiles.length === 0) {
      setMessage("Please select valid JPG, PNG or WEBP images.");
      return;
    }

    if (images.length + validFiles.length > 50) {
      setMessage("Maximum 50 images are allowed.");
      return;
    }

    const newImages = validFiles.map((file) => ({
      id: crypto.randomUUID(),
      file,
      url: URL.createObjectURL(file),
    }));

    setImages((prev) => [...prev, ...newImages]);
    setMessage("");
  };

  // Remove image
  const removeImage = (id) => {
    setImages((prev) => {
      const selected = prev.find((img) => img.id === id);

      if (selected) {
        URL.revokeObjectURL(selected.url);
      }

      return prev.filter((img) => img.id !== id);
    });
  };

  // Move images up or down
  const moveImage = (index, direction) => {
    setImages((prev) => {
      const updated = [...prev];
      const newIndex = index + direction;

      if (newIndex < 0 || newIndex >= updated.length) {
        return prev;
      }

      [updated[index], updated[newIndex]] = [
        updated[newIndex],
        updated[index],
      ];

      return updated;
    });
  };

  // Convert image to JPEG data URL using browser canvas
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

          // White background for transparent images
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, canvas.width, canvas.height);
          context.drawImage(image, 0, 0);

          const data = canvas.toDataURL("image/jpeg", 0.92);

          URL.revokeObjectURL(objectUrl);
          resolve(data);
        } catch (error) {
          URL.revokeObjectURL(objectUrl);
          reject(error);
        }
      };

      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Unable to read image."));
      };

      image.src = objectUrl;
    });
  };

  // Generate PDF
  const generatePDF = async () => {
    if (images.length === 0) {
      setMessage("Please upload images first.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const pdf = new jsPDF({
        orientation: orientation,
        unit: "mm",
        format: pageSize,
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
      }

      pdf.save("Img2PDF.pdf");
      setMessage("PDF generated and downloaded successfully!");
    } catch (error) {
      console.error("PDF Error:", error);
      setMessage("Something went wrong while generating PDF.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app">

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
          Get Started
        </a>
      </header>

      {/* HERO SECTION */}
      <main id="home">

        <section className="hero">
          <span className="hero-tag">
            FREE ONLINE PDF CONVERTER
          </span>

          <h1>
            Convert Images Into
            <br />
            <span>PDF</span> Instantly.
          </h1>

          <p>
            Convert multiple JPG, PNG and WEBP images
            into a single PDF document in seconds.
            Fast, simple and secure.
          </p>
        </section>

        {/* UPLOAD SECTION */}
        <section className="converter" id="converter">

          <div
            className="upload-area"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleUpload(e.dataTransfer.files);
            }}
          >
            <div className="upload-icon">↑</div>

            <h2>Upload Your Images</h2>

            <p>
              Drag and drop your images here
              or browse your computer.
            </p>

            <label className="upload-btn">
              Browse Images

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                onChange={(e) => {
                  handleUpload(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>

            <small>JPG, PNG and WEBP supported</small>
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
                <h2>Uploaded Images</h2>
                <span>{images.length} Images</span>
              </div>

              <div className="image-grid">

                {images.map((image, index) => (
                  <div className="image-card" key={image.id}>

                    <img
                      src={image.url}
                      alt={image.file.name}
                    />

                    <div className="image-info">
                      <p title={image.file.name}>
                        {image.file.name}
                      </p>

                      <span>Page {index + 1}</span>
                    </div>

                    <div className="image-actions">

                      <button
                        onClick={() => moveImage(index, -1)}
                        disabled={index === 0}
                        title="Move up"
                      >
                        ↑
                      </button>

                      <button
                        onClick={() => moveImage(index, 1)}
                        disabled={index === images.length - 1}
                        title="Move down"
                      >
                        ↓
                      </button>

                      <button
                        className="remove-btn"
                        onClick={() => removeImage(image.id)}
                        title="Remove image"
                      >
                        ✕
                      </button>

                    </div>
                  </div>
                ))}

              </div>

              {/* PDF SETTINGS */}
              <div className="settings">

                <div>
                  <label htmlFor="pageSize">
                    PDF Page Size
                  </label>

                  <select
                    id="pageSize"
                    value={pageSize}
                    onChange={(e) => setPageSize(e.target.value)}
                  >
                    <option value="a4">A4</option>
                    <option value="letter">Letter</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="orientation">
                    PDF Orientation
                  </label>

                  <select
                    id="orientation"
                    value={orientation}
                    onChange={(e) => setOrientation(e.target.value)}
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>

                <button
                  className="convert-btn"
                  onClick={generatePDF}
                  disabled={loading}
                >
                  {loading
                    ? "Converting..."
                    : "Convert & Download PDF ↓"}
                </button>

              </div>
            </div>
          )}
        </section>

        {/* FEATURES */}
        <section className="features" id="about">
          <h2>Why Choose Img2PDF?</h2>

          <div className="feature-grid">

            <article>
              <span>⚡</span>
              <h3>Fast Conversion</h3>
              <p>Convert multiple images into PDF quickly.</p>
            </article>

            <article>
              <span>🔒</span>
              <h3>Privacy First</h3>
              <p>Images are processed locally in your browser.</p>
            </article>

            <article>
              <span>✨</span>
              <h3>Easy to Use</h3>
              <p>Simple and user-friendly interface.</p>
            </article>

          </div>
        </section>

      </main>

      {/* FOOTER */}
      <footer className="footer">
        <h3>Img2PDF</h3>
        <p>From Pixels to Pages.</p>
        <p>© 2026 Img2PDF. All rights reserved.</p>
      </footer>

    </div>
  );
}

export default App;
