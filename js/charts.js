const CHART_COLORS = ["#10a879", "#4b7bec", "#f2a93b", "#9b72e8", "#e65e68", "#2ba5b7", "#d075b1", "#7f9c3a"];

function prepareCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(Math.round(rect.width), 1);
  const height = Math.max(Math.round(rect.height), 1);

  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);

  const context = canvas.getContext("2d");
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

function cssColor(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function roundedRect(context, x, y, width, height, radius) {
  const safeRadius = Math.min(radius, Math.abs(width) / 2, Math.abs(height) / 2);
  context.beginPath();
  context.roundRect(x, y, width, height, safeRadius);
  context.fill();
}

function compactNumber(value) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(value >= 10_000_000 ? 0 : 1)}m`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}k`;
  return Math.round(value).toString();
}

export function drawBarChart(canvas, data) {
  if (!canvas || !data.length) return;
  const { context, width, height } = prepareCanvas(canvas);
  const padding = { top: 14, right: 10, bottom: 34, left: 42 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const maxValue = Math.max(...data.flatMap((item) => [item.income, item.expense]), 1);
  const upper = maxValue * 1.15;
  const gridColor = cssColor("--border");
  const labelColor = cssColor("--text-faint");
  const incomeColor = cssColor("--green");
  const expenseColor = cssColor("--red");

  context.font = '10px "DM Sans", sans-serif';
  context.textBaseline = "middle";
  context.lineWidth = 1;

  for (let index = 0; index <= 4; index += 1) {
    const y = padding.top + (chartHeight / 4) * index;
    const value = upper - (upper / 4) * index;
    context.strokeStyle = gridColor;
    context.beginPath();
    context.moveTo(padding.left, y);
    context.lineTo(width - padding.right, y);
    context.stroke();
    context.fillStyle = labelColor;
    context.textAlign = "right";
    context.fillText(compactNumber(value), padding.left - 8, y);
  }

  const groupWidth = chartWidth / data.length;
  const barWidth = Math.min(18, groupWidth * 0.22);

  data.forEach((item, index) => {
    const centerX = padding.left + groupWidth * index + groupWidth / 2;
    const incomeHeight = (item.income / upper) * chartHeight;
    const expenseHeight = (item.expense / upper) * chartHeight;

    context.fillStyle = incomeColor;
    roundedRect(context, centerX - barWidth - 2, padding.top + chartHeight - incomeHeight, barWidth, incomeHeight, 4);
    context.fillStyle = expenseColor;
    roundedRect(context, centerX + 2, padding.top + chartHeight - expenseHeight, barWidth, expenseHeight, 4);

    context.fillStyle = labelColor;
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillText(item.label, centerX, height - 8);
  });
}

export function drawDonutChart(canvas, data, options = {}) {
  if (!canvas || !data.length) return;
  const { context, width, height } = prepareCanvas(canvas);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = Math.max(Math.min(width, height) / 2 - (options.padding ?? 7), 10);
  const lineWidth = Math.max(radius * (options.thickness ?? 0.3), 9);
  let startAngle = -Math.PI / 2;

  context.lineWidth = lineWidth;
  context.lineCap = "butt";

  data.forEach((item, index) => {
    const angle = (item.value / total) * Math.PI * 2;
    context.strokeStyle = item.color || CHART_COLORS[index % CHART_COLORS.length];
    context.beginPath();
    context.arc(centerX, centerY, radius - lineWidth / 2, startAngle, startAngle + angle);
    context.stroke();
    startAngle += angle;
  });
}

export function chartColors() {
  return [...CHART_COLORS];
}
