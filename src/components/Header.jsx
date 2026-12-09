
function Header() {
  return (
    <header className="header">
      <a href="/" className="logo">
        <span className="logo-icon">▣</span>
        Img<span>2</span>PDF
      </a>

      <nav>
        <a href="#home">Home</a>
        <a href="#converter">Converter</a>
        <a href="#about">About</a>
      </nav>

      <a href="#converter" className="header-btn">
        Get Started →
      </a>
    </header>
  );
}

export default Header;
