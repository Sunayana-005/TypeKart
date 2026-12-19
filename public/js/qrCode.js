/**
 * public/js/qrCode.js
 * -------------------
 * Renders a crisp, scannable inline SVG QR code directly in the browser using
 * our locally served `/vendor/qrcode.js` library (100% offline, zero CDN calls).
 */

(function () {
  function renderQrSvg(containerEl, urlText) {
    if (!containerEl) return;

    if (typeof window.qrcode !== "function") {
      containerEl.textContent = "QR unavailable";
      return;
    }

    // Type 0 = auto-size version, "M" = 15% error correction (fast phone camera scan)
    const qr = window.qrcode(0, "M");
    qr.addData(urlText);
    qr.make();

    // Generate clean scalable SVG markup (cellSize=4, margin=2)
    containerEl.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }

  window.QrHelper = { renderQrSvg };
})();
