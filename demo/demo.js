import { events } from "./events.js"
const $ = (id) => document.getElementById(id)
let player, invert, parse
const images = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue
    target.src = target.dataset.src
    images.unobserve(target)
  }
})
const icons = {
  view: "m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10",
  open: "M5 19 19 5M6 5h13v13",
  moon: "M20.5 14a9 9 0 0 1-10.5-10.5A9 9 0 1 0 20.5 14Z",
  sun: "M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  book: "M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21",
  code: "m7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16",
  reset: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  prev: "M16 5 8 12l8 7",
  next: "M8 5l8 7-8 7",
  play: "M7 4v16l13-8Z",
  pause: "M6 4h4v16H6zM14 4h4v16h-4z",
  swap: "M3 8h17l-4-4M21 16H4l4 4",
  close: "M5 5l14 14M19 5 5 19",
}
const icon = (name) =>
  `<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="${["play", "pause", "first", "last"].includes(name) ? "currentColor" : "none"}"><path d="${icons[name]}"/></svg>`
document
  .querySelectorAll("[data-icon]")
  .forEach((b) => b.insertAdjacentHTML("afterbegin", icon(b.dataset.icon)))
function setTheme(dark) {
  document.documentElement.dataset.theme = dark ? "dark" : "light"
  $("theme").ariaPressed = String(dark)
  $("theme").innerHTML = icon(dark ? "sun" : "moon")
}
setTheme(localStorage.getItem("theme") === "dark")
$("theme").onclick = () => {
  setTheme(document.documentElement.dataset.theme !== "dark")
  localStorage.setItem("theme", document.documentElement.dataset.theme)
}

for (const [key, event] of Object.entries(events)) {
  const card = document.createElement("button")
  card.className = "card"
  card.dataset.puzzle = key
  card.dataset.group = Number(key) ? "cube" : "side"
  card.setAttribute("aria-haspopup", "dialog")
  card.innerHTML = `<img alt="" width="420" height="420" decoding="async" data-src="./snapshots/${key}.webp"><span>${event.name}${icon("open")}</span>`
  card.onclick = () => openPuzzle(key)
  $("gallery").append(card)
  images.observe(card.querySelector("img"))
}
for (const filter of $("filters").children) {
  filter.onclick = () => {
    for (const b of $("filters").children) b.ariaPressed = String(b === filter)
    for (const card of $("gallery").children)
      card.hidden =
        filter.dataset.filter !== "all" &&
        filter.dataset.filter !== card.dataset.group
  }
}
let id = "333"
async function openPuzzle(key) {
  id = key
  const event = events[id]
  $("title").textContent = event.name
  $("more").open = false
  $("sim").showModal()
  $("sim").scrollTop = 0
  $("sim").setAttribute("aria-busy", "true")
  $("status").textContent = "Loading puzzle…"
  try {
    const library = await import("../web/player.js")
    if (!$("sim").open || id !== key || player) return
    invert = library.invert
    parse = library.parse
    player = document.createElement("turnkit-player")
    player.setAttribute("no-controls", "")
    player.setAttribute("puzzle", id)
    player.speed = parseFloat($("speed").value)
    $("home").before(player)
    player.onchange = sync
    $("sim").removeAttribute("aria-busy")
    $("status").textContent = ""
  } catch {
    $("status").textContent =
      "Could not load this puzzle. Refresh the page to retry."
    return
  }
  $("preset").replaceChildren(
    ...[...event.cases.map((c) => c[0]), "Solved", "Custom"].map(
      (name) => new Option(name, name),
    ),
  )
  $("notation").textContent = event.notation
  $("keys").replaceChildren()
  $("keys").style.gridTemplateColumns =
    "repeat(" + (event.columns || 6) + ",minmax(0,1fr))"
  for (const move of event.keys) button("keys", move, () => manual(move))
  preset()
  player.resetView()
}
$("dismiss").onclick = () => $("sim").close()
$("sim").onclose = () => {
  player?.remove()
  player = null
}
$("embed").addEventListener("click", () => player.pause())
let setup = ""

function button(parent, text, click) {
  const b = document.createElement("button")
  b.textContent = text
  b.onclick = click
  $(parent).append(b)
}
function sync() {
  const moves = player.moves,
    n = player.index
  $("counter").textContent = n + " / " + moves.length
  $("timeline").max = moves.length
  $("timeline").value = n
  $("play").innerHTML = icon(player.playing ? "pause" : "play")
  $("play").ariaLabel = player.playing ? "Pause" : "Play"
  $("first").disabled = $("prev").disabled = !n
  $("next").disabled = n === moves.length
  $("play").disabled = !moves.length
  for (const key of $("keys").children) key.disabled = player.playing
}
function load() {
  try {
    const alg = $("alg").value
    parse(alg, id)
    setup = $("setup").checked ? (fixed ? setup : invert(alg, id)) : ""
    player.load(alg, setup)
    $("error").textContent = ""
  } catch (e) {
    player.pause()
    $("error").textContent = e.message
  }
}
function preset() {
  fixed = false
  resetLabel()
  const i = $("preset").selectedIndex
  if ($("preset").value === "Custom") return
  const [, alg, inverse] = events[id].cases[i] ?? []
  $("alg").value = alg ?? ""
  $("setup").checked = Boolean(inverse)
  load()
}
$("preset").onchange = preset
$("alg").oninput = () => {
  $("preset").value = "Custom"
  load()
}
$("setup").onchange = () => {
  fixed = false
  resetLabel()
  load()
}
$("invert").onclick = () => {
  if ($("error").textContent) return
  try {
    $("alg").value = invert($("alg").value, id)
  } catch {
    $("error").textContent = "Cannot invert standalone pins"
    return
  }
  $("alg").oninput()
}
$("clear").onclick = () => {
  $("preset").value = "Solved"
  preset()
}
function manual(move) {
  if (player.playing) return
  try {
    player.apply(move)
  } catch (e) {
    $("error").textContent = e.message
    return
  }
  $("error").textContent = ""
  $("preset").value = "Custom"
  $("alg").value = player.moves.join(" ")
  $("setup").parentElement.lastChild.textContent = setup
    ? "Keep original case setup"
    : "Start from inverse case"
  $("setup").checked = Boolean(setup)
  fixed = Boolean(setup)
}
let fixed = false

function resetLabel() {
  $("setup").parentElement.lastChild.textContent = "Start from inverse case"
}

$("home").onclick = () => player.resetView()
$("play").onclick = () => (player.playing ? player.pause() : player.play())
$("first").onclick = () => player.reset()
$("next").onclick = () => player.step()
$("prev").onclick = () => player.step(-1)
$("speed").onchange = () => (player.speed = parseFloat($("speed").value))
$("timeline").oninput = () => player.seek(+$("timeline").value)
const dialog = $("info")
function openDialog(embed) {
  dialog.querySelector("h2").textContent = embed
    ? "Embed player"
    : "Puzzle guide"
  $("snippet").hidden = !embed
  $("help").hidden = embed
  $("copy").textContent = "Copy code"
  if (embed)
    dialog.querySelector("pre").textContent =
      `<script type="module" src="./turnkit/player.js"></script>
<turnkit-player puzzle="${id}"
  alg="${player.moves.join(" ")}"
  setup="${setup}"></turnkit-player>`
  dialog.showModal()
}
$("docs").onclick = () => openDialog(false)
$("embed").onclick = () => openDialog(true)
$("close").onclick = () => dialog.close()
for (const method of $("methods").children) {
  method.onclick = () => {
    for (const button of $("methods").children) {
      button.ariaPressed = String(button === method)
      $(button.getAttribute("aria-controls")).hidden = button !== method
    }
  }
}

for (const button of document.querySelectorAll("[data-copy]")) {
  const label = button.textContent
  const block = $(button.dataset.copy)
  let timer
  button.onclick = async () => {
    clearTimeout(timer)
    try {
      await navigator.clipboard.writeText(block.textContent)
      button.textContent = "Copied"
    } catch {
      const range = document.createRange()
      range.selectNodeContents(block)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      button.textContent = "Text selected"
    }
    timer = setTimeout(() => (button.textContent = label), 2200)
  }
}
