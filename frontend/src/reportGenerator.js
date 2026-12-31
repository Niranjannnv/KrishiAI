import { jsPDF } from "jspdf";

async function loadImageAsDataUrl(src) {
  if (!src) return null;
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = src;
    });
    const canvas = document.createElement("canvas");
    const maxW = 800;
    const scale = Math.min(1, maxW / (img.naturalWidth || maxW));
    canvas.width = Math.round((img.naturalWidth || 400) * scale);
    canvas.height = Math.round((img.naturalHeight || 300) * scale);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return {
      dataUrl: canvas.toDataURL("image/jpeg", 0.9),
      width: canvas.width,
      height: canvas.height,
      imgEl: img,
    };
  } catch {
    return null;
  }
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function buildReportCanvas(item, fallbackImageUrl = "") {
  const width = 960;
  const pad = 44;
  const contentW = width - pad * 2;
  const imgData = await loadImageAsDataUrl(item.image_url || fallbackImageUrl);

  const scratch = document.createElement("canvas");
  const sctx = scratch.getContext("2d");
  sctx.font = "17px system-ui, -apple-system, sans-serif";

  const issueText = item.problem || "Not recorded";
  const reasonText = item.reason || "Check performed; see remedies and weather guidance below.";
  const remediesArr =
    item.remedies && item.remedies.length > 0
      ? item.remedies
      : ["Inspect leaves regularly, maintain drainage, and consult your Krishi Bhavan if symptoms spread."];

  const issueLines = wrapCanvasText(sctx, issueText, contentW);
  const reasonLines = wrapCanvasText(sctx, reasonText, contentW);
  const remedyLines = remediesArr.flatMap((r, i) =>
    wrapCanvasText(sctx, `${i + 1}. ${r}`, contentW - 12)
  );
  const medLines =
    item.treatment?.type === "approved_medicine"
      ? wrapCanvasText(
          sctx,
          `${item.treatment.medicine} — ${item.treatment.dose_per_hectare} in ${item.treatment.water_volume} (Wait ${item.treatment.waiting_days} days)`,
          contentW
        )
      : [];

  const weatherCombined = [item.weather_advice, item.monthly_weather, item.weather_precautions]
    .filter(Boolean)
    .join(" | ");
  const weatherLines = weatherCombined ? wrapCanvasText(sctx, weatherCombined, contentW) : [];
  const safetyLines = item.safety_note ? wrapCanvasText(sctx, item.safety_note, contentW) : [];

  const imgBoxH = imgData ? 250 : 0;
  const totalH =
    130 +
    95 +
    (imgData ? imgBoxH + 26 : 0) +
    (44 + issueLines.length * 25) +
    (44 + reasonLines.length * 25) +
    (44 + remedyLines.length * 25) +
    (medLines.length ? 44 + medLines.length * 25 : 0) +
    (weatherLines.length ? 44 + weatherLines.length * 25 : 0) +
    (safetyLines.length ? 44 + safetyLines.length * 24 : 0) +
    56;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.max(700, totalH);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#fafaf9";
  ctx.fillRect(0, 0, width, canvas.height);

  // Header
  ctx.fillStyle = "#0A0A0B";
  ctx.fillRect(0, 0, width, 110);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
  ctx.fillText("KrishiAI · Kerala Farm Assistant", pad, 48);
  ctx.font = "16px system-ui, -apple-system, sans-serif";
  ctx.fillStyle = "#4ADE80";
  const dateStr = item.created_at ? new Date(item.created_at).toLocaleString() : new Date().toLocaleString();
  ctx.fillText(`Crop Health Report · ${dateStr}`, pad, 80);

  let y = 148;
  ctx.fillStyle = "#0A0A0B";
  ctx.font = "bold 24px system-ui, -apple-system, sans-serif";
  ctx.fillText(`Crop: ${item.crop || "-"}`, pad, y);
  y += 30;

  ctx.fillStyle = "#57534e";
  ctx.font = "16px system-ui, -apple-system, sans-serif";
  const gpsText = item.lat && item.lon ? ` (${Number(item.lat).toFixed(4)}, ${Number(item.lon).toFixed(4)})` : "";
  ctx.fillText(`Location: ${item.district || "-"}${gpsText}`, pad, y);
  y += 28;

  if (imgData?.imgEl) {
    const drawW = Math.min(360, contentW);
    const drawH = Math.min(imgBoxH, Math.round((imgData.height / imgData.width) * drawW));
    ctx.drawImage(imgData.imgEl, pad, y, drawW, drawH);
    y += drawH + 26;
  }

  const drawBlock = (title, lines, color = "#16A34A") => {
    if (!lines.length) return;
    ctx.fillStyle = color;
    ctx.font = "bold 18px system-ui, -apple-system, sans-serif";
    ctx.fillText(title, pad, y);
    y += 25;
    ctx.fillStyle = "#1c1917";
    ctx.font = "17px system-ui, -apple-system, sans-serif";
    for (const l of lines) {
      ctx.fillText(l, pad, y);
      y += 25;
    }
    y += 14;
  };

  drawBlock("Issue / Problem", issueLines, "#b45309");
  drawBlock("Why (Reason)", reasonLines, "#0A0A0B");
  drawBlock("Remedies", remedyLines, "#16A34A");
  drawBlock("Approved Medicine", medLines, "#047857");
  drawBlock("Weather & 30-Day Crop Precautions", weatherLines, "#0369a1");
  drawBlock("Safety Note", safetyLines, "#57534e");

  return canvas;
}

export async function downloadPdfReport(item, fallbackImageUrl = "") {
  const canvas = await buildReportCanvas(item, fallbackImageUrl);
  const imgDataUrl = canvas.toDataURL("image/jpeg", 0.94);

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const drawW = pageWidth;
  const drawH = (canvas.height / canvas.width) * drawW;

  if (drawH <= pageHeight) {
    doc.addImage(imgDataUrl, "JPEG", 0, 0, drawW, drawH);
  } else {
    const scale = pageHeight / drawH;
    const fitW = drawW * scale;
    const xOffset = (pageWidth - fitW) / 2;
    doc.addImage(imgDataUrl, "JPEG", xOffset, 0, fitW, pageHeight);
  }

  const safeCrop = (item.crop || "crop").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  doc.save(`kerala-farm-report-${safeCrop}.pdf`);
}

export async function downloadImageReport(item, fallbackImageUrl = "") {
  const canvas = await buildReportCanvas(item, fallbackImageUrl);
  const link = document.createElement("a");
  const safeCrop = (item.crop || "crop").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  link.download = `kerala-farm-report-${safeCrop}.png`;
  link.href = canvas.toDataURL("image/png");
  link.click();
}
