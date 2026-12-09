
function ImagePreview({ images, onRemove, onMove }) {
  if (images.length === 0) return null;

  return (
    <div className="preview-section">
      <div className="preview-heading">
        <h2>Uploaded Images</h2>
        <span>{images.length} images</span>
      </div>

      <div className="image-grid">
        {images.map((image, index) => (
          <div className="image-card" key={image.id}>
            <img src={image.url} alt={image.file.name} />

            <div className="image-info">
              <p title={image.file.name}>
                {image.file.name}
              </p>

              <span>Page {index + 1}</span>
            </div>

            <div className="image-actions">
              <button
                onClick={() => onMove(index, -1)}
                disabled={index === 0}
                aria-label="Move image up"
              >
                ↑
              </button>

              <button
                onClick={() => onMove(index, 1)}
                disabled={index === images.length - 1}
                aria-label="Move image down"
              >
                ↓
              </button>

              <button
                className="remove-btn"
                onClick={() => onRemove(image.id)}
                aria-label="Remove image"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default ImagePreview;
