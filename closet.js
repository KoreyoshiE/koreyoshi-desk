const board = document.querySelector(".board");
const prints = board.querySelector(".prints");
const controls = document.querySelector(".controls");
const viewer = document.querySelector(".viewer");
let scale = 1;
let x = 0;
let y = 0;
let drag;

function apply() {
  const capX = Math.max(0, (prints.offsetWidth * scale - board.clientWidth) / 2) + 50;
  const capY = Math.max(0, (prints.offsetHeight * scale - board.clientHeight) / 2) + 50;
  x = Math.max(-capX, Math.min(x, capX));
  y = Math.max(-capY, Math.min(y, capY));
  prints.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}

function zoom(delta) {
  scale = Math.min(2.5, Math.max(0.7, scale + delta));
  apply();
}

board.classList.add("interactive");
controls.hidden = false;
controls.querySelector("[data-zoom=in]").onclick = () => zoom(0.2);
controls.querySelector("[data-zoom=out]").onclick = () => zoom(-0.2);
controls.querySelector("[data-reset]").onclick = () => {
  x = y = 0;
  scale = 1;
  apply();
};
board.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x, y, moved: false };
});
board.addEventListener("pointermove", event => {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.startX;
  const dy = event.clientY - drag.startY;
  if (!drag.moved && Math.hypot(dx, dy) < 7) return;
  if (!drag.moved) board.setPointerCapture(drag.id);
  drag.moved = true;
  board.classList.add("moving");
  x = drag.x + dx;
  y = drag.y + dy;
  apply();
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  window.addEventListener(type, event => {
    if (!drag || event.pointerId !== drag.id) return;
    drag = undefined;
    board.classList.remove("moving");
  });
}
board.addEventListener("keydown", event => {
  if (event.target !== board) return;
  const changes = {ArrowLeft: [36, 0], ArrowRight: [-36, 0], ArrowUp: [0, 36], ArrowDown: [0, -36]};
  if (!changes[event.key]) return;
  event.preventDefault();
  const [dx, dy] = changes[event.key];
  x += dx;
  y += dy;
  apply();
});
prints.addEventListener("click", event => {
  const tile = event.target.closest(".print");
  if (!tile || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const picture = viewer.querySelector("img");
  picture.alt = tile.querySelector("img").alt;
  picture.src = tile.href;
  viewer.querySelector("p").textContent = tile.dataset.title;
  viewer.showModal();
});
window.addEventListener("resize", apply);
