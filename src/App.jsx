import { useEffect, useRef, useState } from "react";
import Cropper from "react-easy-crop";
import { jsPDF } from "jspdf";
import "./App.css";

const MAX_IMAGES = 50;

const QUALITY_OPTIONS = {
  low: 0.55,
  medium: 0.75,
  high: 0.92,
};

const createImage = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load this image."));
    image.src = src;
  });

const getRotatedSize = (width, height, rotation) => {
  const radians = (rotation * Math.PI) / 180;
  return {
    width:
      Math.abs(Math.cos(radians)) * width +
      Math.abs(Math.sin(radians)) * height,
    height:
      Math.abs(Math.sin(radians)) * width +
      Math.abs(Math.cos(radians)) * height,
  };
};

// Creates a cropped image while respecting the rotation selected in the crop editor.
const getCroppedImage = async (imageSrc, crop, rotation = 0) => {
  const image = await createImage(imageSrc);
  const rotatedSize = getRotatedSize(
    image.naturalWidth,
    image.naturalHeight,
    rotation
  );

  const rotatedCanvas = document.createElement("canvas");
  rotatedCanvas.width = Math.round(rotatedSize.width);
  rotatedCanvas.height = Math.round(rotatedSize.height);

  const rotatedContext = rotatedCanvas.getContext("2d");
  if (!rotatedContext) throw new Error("Canvas is not supported.");

  rotatedContext.translate(
    rotatedCanvas.width / 2,
    rotatedCanvas.height / 2
  );
  rotatedContext.rotate((rotation * Math.PI) / 180);
  rotatedContext.drawImage(
    image,
    -image.naturalWidth / 2,
    -image.naturalHeight / 2
  );

  const cropCanvas = document.createElement("canvas");
  cropCanvas.width = Math.max(1, Math.round(crop.width));
  cropCanvas.height = Math.max(1, Math.round(crop.height));

  const cropContext = cropCanvas.getContext("2d");
  if (!cropContext) throw new Error("Canvas is not supported.");

  cropContext.drawImage(
    rotatedCanvas,
    Math.round(crop.x),
    Math.round(crop.y),
    Math.round(crop.width),
    Math.round(crop.height),
    0,
    0,
    cropCanvas.width,
    cropCanvas.height
  );

  return cropCanvas.toDataURL("image/png");
};

// Converts an image source to JPEG, applying its current rotation for the PDF.
const convertImage = async (source, rotation, quality) => {
  const image = await createImage(source);
  const rotatedSize = getRotatedSize(
    image.naturalWidth,
    image.naturalHeight,
    rotation
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(rotatedSize.width));
  canvas.height = Math.max(1, Math.round(rotatedSize.height));

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not supported.");

  // JPEG does not support transparency, so use a white background.
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.translate(canvas.width / 2, canvas.height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.drawImage(
    image,
    -image.naturalWidth / 2,
    -image.naturalHeight / 2
  );

  return canvas.toDataURL("image/jpeg", QUALITY_OPTIONS[quality]);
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

  const [cropImageId, setCropImageId] = useState(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [cropSaving, setCropSaving] = useState(false);

  const draggedIndex = useRef(null);
  const imagesRef = useRef([]);

  imagesRef.current = images;

  useEffect(() => {
    return () => {
      imagesRef.current.forEach((image) => URL.revokeObjectURL(image.url));
    };
  }, []);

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
      editedDataUrl: null,
      rotation: 0,
    }));

    setImages((previous) => [...previous, ...newImages]);
    setMessage(
      invalidCount
        ? `${validFiles.length} images added. ${invalidCount} unsupported files skipped.`
        : `${validFiles.length} images added successfully.`
    );
  };

  const removeImage = (id) => {
    setImages((previous) => {
      const selected = previous.find((image) => image.id === id);
      if (selected) URL.revokeObjectURL(selected.url);
      return previous.filter((image) => image.id !== id);
    });
    if (cropImageId === id) closeCropEditor();
    setMessage("Image removed.");
  };

  const clearAllImages = () => {
    images.forEach((image) => URL.revokeObjectURL(image.url));
    setImages([]);
    setProgress(0);
    setCropImageId(null);
    setMessage("All images cleared.");
  };

  const moveImage = (index, direction) => {
    setImages((previous) => {
      const updated = [...previous];
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= updated.length) return previous;
      [updated[index], updated[nextIndex]] = [
        updated[nextIndex],
        updated[index],
      ];
      return updated;
    });
  };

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

  const rotateImage = (id, degrees) => {
    setImages((previous) =>
      previous.map((image) =>
        image.id === id
          ? { ...image, rotation: (image.rotation + degrees + 360) % 360 }
          : image
      )
    );
  };

  const openCropEditor = (image) => {
    setCropImageId(image.id);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(image.rotation);
    setCroppedAreaPixels(null);
  };

  const closeCropEditor = () => {
    setCropImageId(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setRotation(0);
    setCroppedAreaPixels(null);
    setCropSaving(false);
  };

  const onCropComplete = (_croppedArea, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels);
  };

  const applyCrop = async () => {
    const selectedImage = images.find((image) => image.id === cropImageId);
    if (!selectedImage || !croppedAreaPixels) {
      setMessage("Please select a crop area first.");
      return;
    }

    setCropSaving(true);
    try {
      const source = selectedImage.editedDataUrl || selectedImage.url;
      const croppedDataUrl = await getCroppedImage(
        source,
        croppedAreaPixels,
        rotation
      );

      setImages((previous) =>
        previous.map((image) =>
          image.id === cropImageId
            ? {
                ...image,
                editedDataUrl: croppedDataUrl,
                rotation: 0,
              }
            : image
        )
      );
      closeCropEditor();
      setMessage("Crop applied successfully.");
    } catch (error) {
      console.error("Crop error:", error);
      setMessage(error.message || "Unable to crop this image.");
      setCropSaving(false);
    }
  };

  const getSafeFileName = () => {
    const cleanedName = fileName
      .trim()
      .replace(/\.pdf$/i, "")
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
      .replace(/\s+/g, " ");
    return cleanedName || "Img2PDF";
  };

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
        const currentImage = images[i];
        const source = currentImage.editedDataUrl || currentImage.url;
        const data = await convertImage(
          source,
          currentImage.rotation,
          quality
        );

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

        if (i > 0) pdf.addPage();
        pdf.addImage(data, "JPEG", x, y, width, height);

        const completed = Math.round(((i + 1) / images.length) * 100);
        setProgress(completed);
        setMessage(`Processing image ${i + 1} of ${images.length}...`);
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

  const activeCropImage = images.find((image) => image.id === cropImageId);
  const cropImageSource = activeCropImage
    ? activeCropImage.editedDataUrl || activeCropImage.url
    : null;

  return (
    <div className="app" id="home">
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
        <section className="hero">
          <span className="hero-tag">✦ FREE ONLINE PDF CONVERTER</span>
          <h1>
            Convert Images Into
            <br />
            <span>PDF</span> Instantly.
          </h1>
          <p>
            Turn multiple JPG, PNG and WEBP images into one clean PDF. Arrange
            your pages, edit images, customize your settings and download.
          </p>
          <a href="#converter" className="hero-link">
            Start converting ↓
          </a>
        </section>

        <section className="converter" id="converter">
          <div
            className="upload-area"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              if (!loading) handleUpload(event.dataTransfer.files);
            }}
          >
            <div className="upload-icon">↑</div>
            <h2>Upload your images</h2>
            <p>Drag and drop images here, or browse your computer.</p>
            <label className="upload-btn">
              Browse images
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                hidden
                disabled={loading}
                onChange={(event) => {
                  handleUpload(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>
            <small>JPG, PNG and WEBP · Up to 50 images</small>
          </div>

          {message && (
            <p className="message" role="status">
              {message}
            </p>
          )}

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
                {images.map((image, index) => {
                  const previewSource = image.editedDataUrl || image.url;
                  return (
                    <article
                      className="image-card"
                      key={image.id}
                      draggable={!loading && !cropImageId}
                      onDragStart={() => {
                        draggedIndex.current = index;
                      }}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => {
                        event.preventDefault();
                        handleCardDrop(index);
                      }}
                      onDragEnd={() => {
                        draggedIndex.current = null;
                      }}
                    >
                      <div className="image-number">PAGE {index + 1}</div>
                      <div className="image-preview-frame">
                        <img
                          src={previewSource}
                          alt={image.file.name}
                          style={{ transform: `rotate(${image.rotation}deg)` }}
                        />
                      </div>

                      <div className="image-info">
                        <p title={image.file.name}>{image.file.name}</p>
                        <span>
                          {(image.file.size / 1024 / 1024).toFixed(2)} MB
                          {image.editedDataUrl ? " · Edited" : ""}
                        </span>
                      </div>

                      <div className="image-actions">
                        <button
                          type="button"
                          onClick={() => rotateImage(image.id, -90)}
                          disabled={loading}
                          title="Rotate left"
                          aria-label={`Rotate ${image.file.name} left`}
                        >
                          ↶ 90°
                        </button>
                        <button
                          type="button"
                          onClick={() => rotateImage(image.id, 90)}
                          disabled={loading}
                          title="Rotate right"
                          aria-label={`Rotate ${image.file.name} right`}
                        >
                          ↷ 90°
                        </button>
                        <button
                          type="button"
                          onClick={() => openCropEditor(image)}
                          disabled={loading}
                          title="Crop image"
                        >
                          Crop
                        </button>
                        <button
                          type="button"
                          className="remove-btn"
                          onClick={() => removeImage(image.id)}
                          disabled={loading}
                          title="Remove image"
                          aria-label={`Remove ${image.file.name}`}
                        >
                          ×
                        </button>
                      </div>

                      <div className="image-order-actions">
                        <button
                          type="button"
                          onClick={() => moveImage(index, -1)}
                          disabled={index === 0 || loading}
                          title="Move up"
                        >
                          ↑ Move up
                        </button>
                        <button
                          type="button"
                          onClick={() => moveImage(index, 1)}
                          disabled={index === images.length - 1 || loading}
                          title="Move down"
                        >
                          ↓ Move down
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              <section className="settings-panel">
                <div className="settings-heading">
                  <h2>PDF settings</h2>
                  <p>Make your PDF exactly how you want it.</p>
                </div>

                <div className="settings-grid">
                  <div className="setting-field">
                    <label htmlFor="fileName">PDF file name</label>
                    <input
                      id="fileName"
                      type="text"
                      value={fileName}
                      maxLength={80}
                      placeholder="Enter file name"
                      disabled={loading}
                      onChange={(event) => setFileName(event.target.value)}
                    />
                    <small>.pdf will be added automatically</small>
                  </div>

                  <div className="setting-field">
                    <label htmlFor="pageSize">Page size</label>
                    <select
                      id="pageSize"
                      value={pageSize}
                      disabled={loading}
                      onChange={(event) => setPageSize(event.target.value)}
                    >
                      <option value="a4">A4</option>
                      <option value="letter">Letter</option>
                    </select>
                  </div>

                  <div className="setting-field">
                    <label htmlFor="orientation">Orientation</label>
                    <select
                      id="orientation"
                      value={orientation}
                      disabled={loading}
                      onChange={(event) => setOrientation(event.target.value)}
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </div>

                  <div className="setting-field">
                    <label htmlFor="quality">Image quality</label>
                    <select
                      id="quality"
                      value={quality}
                      disabled={loading}
                      onChange={(event) => setQuality(event.target.value)}
                    >
                      <option value="low">Low — smaller file</option>
                      <option value="medium">Medium — balanced</option>
                      <option value="high">High — best quality</option>
                    </select>
                  </div>
                </div>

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

        <section className="features" id="about">
          <span className="section-eyebrow">MADE TO KEEP IT SIMPLE</span>
          <h2>Why choose Img2PDF?</h2>
          <div className="feature-grid">
            <article>
              <span>⚡</span>
              <h3>Quick conversion</h3>
              <p>Combine multiple images into a PDF in a few clicks.</p>
            </article>
            <article>
              <span>🔒</span>
              <h3>Privacy first</h3>
              <p>Your images are processed locally in your browser.</p>
            </article>
            <article>
              <span>✦</span>
              <h3>Full control</h3>
              <p>
                Reorder, rotate, crop and customize your PDF pages.
              </p>
            </article>
          </div>
        </section>
      </main>

      <footer className="footer">
        <h3>Img2PDF</h3>
        <p>From pixels to pages.</p>
        <small>© 2026 Img2PDF. All rights reserved.</small>
      </footer>

      {activeCropImage && cropImageSource && (
        <div
          className="crop-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !cropSaving) {
              closeCropEditor();
            }
          }}
        >
          <section
            className="crop-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="crop-title"
          >
            <div className="crop-modal-header">
              <div>
                <h2 id="crop-title">Crop image</h2>
                <p>Move and resize the selection to keep the area you need.</p>
              </div>
              <button
                className="crop-close-btn"
                type="button"
                onClick={closeCropEditor}
                disabled={cropSaving}
                aria-label="Close crop editor"
              >
                ×
              </button>
            </div>

            <div className="cropper-container">
              <Cropper
                image={cropImageSource}
                crop={crop}
                zoom={zoom}
                rotation={rotation}
                aspect={4 / 3}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onRotationChange={setRotation}
                onCropComplete={onCropComplete}
              />
            </div>

            <div className="crop-controls">
              <div className="crop-rotate-controls">
                <button
                  type="button"
                  onClick={() => setRotation((value) => (value - 90 + 360) % 360)}
                  disabled={cropSaving}
                >
                  ↶ Rotate left
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((value) => (value + 90) % 360)}
                  disabled={cropSaving}
                >
                  ↷ Rotate right
                </button>
              </div>

              <label className="zoom-control" htmlFor="cropZoom">
                Zoom <strong>{zoom.toFixed(1)}×</strong>
                <input
                  id="cropZoom"
                  type="range"
                  min="1"
                  max="3"
                  step="0.1"
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.target.value))}
                  disabled={cropSaving}
                />
              </label>
            </div>

            <div className="crop-modal-footer">
              <button
                className="crop-cancel-btn"
                type="button"
                onClick={closeCropEditor}
                disabled={cropSaving}
              >
                Cancel
              </button>
              <button
                className="crop-apply-btn"
                type="button"
                onClick={applyCrop}
                disabled={cropSaving || !croppedAreaPixels}
              >
                {cropSaving ? "Applying..." : "Apply crop"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default App;
