"use strict";

const storageKey = "secret-santa-exchange-v1";
const entry = document.querySelector("#entry");
const form = document.querySelector("#entry-form");
const rosterField = document.querySelector("#roster-field");
const rosterInput = document.querySelector("#roster");
const participantInput = document.querySelector("#participant");
const entryError = document.querySelector("#entry-error");
const remaining = document.querySelector("#remaining");
const rolling = document.querySelector("#rolling");
const rollingTitle = document.querySelector("#rolling-title");
const reel = document.querySelector("#reel");
const track = document.querySelector("#reel-track");
const result = document.querySelector("#result");
const drawButton = document.querySelector("#draw");
const nextButton = document.querySelector("#next");
const drawError = document.querySelector("#draw-error");
const controls = document.querySelector("#controls");
const resetButton = document.querySelector("#reset");

let selectedExchange;
let selectedIndex;

function nameKey(name) {
  return name.trim().normalize("NFC").toLowerCase();
}

function loadExchange() {
  return JSON.parse(localStorage.getItem(storageKey));
}

function saveExchange(exchange) {
  localStorage.setItem(storageKey, JSON.stringify(exchange));
}

function withExchangeLock(action) {
  return navigator.locks ? navigator.locks.request(storageKey, action) : action();
}

function makeAssignments(size) {
  const indices = Array.from({ length: size }, (_, index) => index);
  let recipients;
  do {
    recipients = [...indices];
    for (let index = size - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [recipients[index], recipients[other]] = [recipients[other], recipients[index]];
    }
  } while (recipients.some((recipient, index) => recipient === index));

  return recipients;
}

function showEntry(focus = false) {
  rolling.hidden = true;
  entry.hidden = false;
  result.textContent = "";
  entryError.textContent = "";
  participantInput.value = "";

  let exchange;
  try {
    exchange = loadExchange();
  } catch {
    entryError.textContent = "This browser could not load the exchange.";
  }

  rosterField.hidden = Boolean(exchange);
  rosterInput.disabled = Boolean(exchange);
  controls.hidden = !exchange;
  const left = exchange?.drawn.filter((drawn) => !drawn).length;
  form.hidden = left === 0;
  remaining.textContent = left === undefined ? "" :
    left === 0 ? "Everyone has drawn a name." :
    left === 1 ? "1 person left to draw." : `${left} people left to draw.`;

  if (focus) {
    if (left === 0) resetButton.focus();
    else if (exchange) participantInput.focus();
    else rosterInput.focus();
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  entryError.textContent = "";
  const participant = nameKey(participantInput.value);

  try {
    const selection = await withExchangeLock(() => {
      let exchange = loadExchange();
      if (!exchange) {
        const names = rosterInput.value.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
        if (names.length < 2) return { error: "Enter at least two names to start." };

        const keys = names.map(nameKey);
        if (new Set(keys).size !== names.length) return { error: "Give each person a unique name." };
        if (!keys.includes(participant)) return { error: "Enter your name as it appears on the list." };

        exchange = {
          id: crypto.randomUUID(),
          names,
          recipients: makeAssignments(names.length),
          drawn: names.map(() => false),
        };
        saveExchange(exchange);
      }

      const index = exchange.names.findIndex((name) => nameKey(name) === participant);
      if (index === -1) return { error: "Enter your name as it appears on the list." };
      if (exchange.drawn[index]) return { error: "You’ve already drawn a name in this exchange." };
      return { exchange, index };
    });

    if (selection.error) {
      entryError.textContent = selection.error;
      return;
    }

    selectedExchange = selection.exchange.id;
    selectedIndex = selection.index;
    rollingTitle.textContent = `Ready to draw, ${selection.exchange.names[selectedIndex]}?`;
    drawError.textContent = "";
    reel.hidden = false;
    drawButton.hidden = false;
    nextButton.textContent = "Back";
    entry.hidden = true;
    controls.hidden = true;
    rolling.hidden = false;
    rollingTitle.focus();
  } catch {
    entryError.textContent = "This browser could not save the exchange.";
  }
});

drawButton.addEventListener("click", async () => {
  drawButton.disabled = true;
  nextButton.disabled = true;
  drawError.textContent = "";

  try {
    const selection = await withExchangeLock(() => {
      const exchange = loadExchange();
      if (exchange?.id !== selectedExchange) return { error: "The exchange has changed. Go back to continue." };
      if (exchange.drawn[selectedIndex]) return { error: "You’ve already drawn a name in this exchange." };

      exchange.drawn[selectedIndex] = true;
      saveExchange(exchange);
      return { name: exchange.names[exchange.recipients[selectedIndex]] };
    });

    if (selection.error) {
      drawError.textContent = selection.error;
      return;
    }

    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await track.animate(
        [{ transform: "translateY(0)" }, { transform: "translateY(-87.5%)" }],
        { duration: 1900, easing: "cubic-bezier(.22,.7,.25,1)" },
      ).finished;
    }

    reel.hidden = true;
    result.textContent = selection.name;
    drawButton.hidden = true;
    nextButton.textContent = "Finish and hide name";
    nextButton.disabled = false;
    nextButton.focus();
  } catch {
    drawError.textContent = "This browser could not complete the draw.";
  } finally {
    drawButton.disabled = false;
    nextButton.disabled = false;
  }
});

nextButton.addEventListener("click", () => showEntry(true));

resetButton.addEventListener("click", async () => {
  if (!confirm("Start a new exchange and clear all current draws?")) return;

  try {
    await withExchangeLock(() => localStorage.removeItem(storageKey));
    showEntry(true);
  } catch {
    entryError.textContent = "This browser could not clear the exchange.";
  }
});

showEntry();
