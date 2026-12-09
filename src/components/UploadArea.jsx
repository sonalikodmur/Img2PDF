
function UploadArea({ onFilesSelected }) {
  const handleDrop = (e) => {
    e.preventDefault();
    onFilesSelected(e.dataTransfer.files);
  };

  const handleChange = (e) => {
    onFilesSelected(e.target.files);
    e.target.value = "";
  };

  return (
    <div
      className="upload-area"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div className="upload-icon">↑</div>

      <h2>Upload Your Images</h2>

      <p>
        Drag and drop your images here or browse
        your computer.
      </p>

      <label className="upload-btn">
        Browse Images
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={handleChange}
        />
      </label>

      <small>Supported formats: JPG, PNG, WEBP</small>
    </div>
  );
}

export default UploadArea;
