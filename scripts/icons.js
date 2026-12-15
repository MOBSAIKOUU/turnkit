import { play, setVolume, stopSound, toSvg } from "jiggicons"
import book from "jiggicons/icons/book"
import cube from "jiggicons/icons/cube"
import puzzle from "jiggicons/icons/puzzle-piece"
import moon from "jiggicons/icons/weather-moon"
import light from "jiggicons/icons/lightbulb"
import music from "jiggicons/icons/music-note-2"

const sound = document.querySelector("#sound")
function setSound(enabled) {
  sound.ariaPressed = String(enabled)
  sound.title = enabled ? "Mute icon sounds" : "Enable icon sounds"
  if (!enabled) stopSound()
  setVolume(enabled ? 0.55 : 0)
}
setSound(localStorage.getItem("iconSounds") !== "off")
sound.hidden = false
sound.addEventListener("click", () => {
  const enabled = sound.ariaPressed !== "true"
  setSound(enabled)
  localStorage.setItem("iconSounds", enabled ? "on" : "off")
})

function enhance(button, getIcon) {
  function draw() {
    const html = toSvg(getIcon(), { size: 19, uid: button.dataset.puzzle || button.id })
    const old = button.querySelector("svg")
    if (old) old.outerHTML = html
    else button.insertAdjacentHTML("afterbegin", html)
  }
  draw()
  button.addEventListener("click", () => {
    // The theme handler replaces its icon when the mode changes.
    if (button.id === "theme") draw()
    play(button, getIcon(), { sound: sound.ariaPressed === "true" })
  })
}
enhance(sound, () => music)
enhance(document.querySelector("#docs"), () => book)
enhance(document.querySelector("#home"), () => cube)
enhance(document.querySelector("#theme"), () =>
  document.documentElement.dataset.theme === "dark" ? light : moon,
)
for (const card of document.querySelectorAll(".card")) {
  enhance(card, () => card.dataset.group === "cube" ? cube : puzzle)
}
