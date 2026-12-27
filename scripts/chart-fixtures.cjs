const fs = require("node:fs"),
  { createCanvas } = require("canvas");
for (const kind of ["bar", "line", "pie", "broken", "offset"]) {
  const canvas = createCanvas(680, 480, "pdf"),
    c = canvas.getContext("2d");
  c.textDrawingMode = "glyph";
  c.font = "18px sans-serif";
  c.textAlign = "center";
  c.fillText("Deney ölçümleri", 340, 30);
  if (kind === "pie") {
    let angle = -Math.PI / 2;
    for (const [color, f] of [
      ["#385adc", 0.5],
      ["#e05732", 0.3],
      ["#17a667", 0.2],
    ]) {
      c.beginPath();
      c.moveTo(340, 250);
      c.arc(340, 250, 180, angle, angle + 2 * Math.PI * f);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      angle += 2 * Math.PI * f;
    }
  } else {
    c.fillStyle = "#000";
    c.lineWidth = 1;
    c.strokeStyle = "#333";
    c.beginPath();
    c.moveTo(90, 80);
    c.lineTo(90, 400);
    c.lineTo(620, 400);
    c.stroke();
    c.textAlign = "right";
    for (let i = 0; i < 5; i++)
      c.fillText(
        String((kind === "offset" ? 100 : 0) + (kind === "broken" && i === 2 ? 19 : i * 20)),
        80,
        406 - 80 * i,
      );
    c.textAlign = "center";
    const months = ["Ocak", "Şubat", "Mart", "Nisan"],
      v = [20, 60, 40, 70];
    c.beginPath();
    for (let i = 0; i < 4; i++) {
      const x = 160 + 128 * i,
        y = 400 - v[i] * 4;
      c.fillStyle = "#000";
      c.fillText(months[i], x, 430);
      if (kind === "line") {
        c.lineTo(x, y);
        continue;
      }
      if (kind === "bar") c.fillText(String(v[i]), x, y - 8);
      c.fillStyle = "#1d59d9";
      c.fillRect(x - 32, y, 64, 400 - y);
    }
    if (kind === "line") {
      c.strokeStyle = "#1d59d9";
      c.lineWidth = 4;
      c.stroke();
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.arc(160 + 128 * i, 400 - v[i] * 4, 6, 0, Math.PI * 2);
        c.fillStyle = "#1d59d9";
        c.fill();
      }
    }
  }
  fs.writeFileSync("tests/fixtures/" + kind + ".pdf", canvas.toBuffer());
}
