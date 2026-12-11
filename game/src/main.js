// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between six screens: title, level card, play, paused,
// level clear, game over and victory.
// ?seed=N fixes the maze. ?shot=play|reveal|exit|win (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createState, stepWorld, handleAction, handleClick } from './world.js';
import { createRenderer, draw, resize, toWorld, SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { createInput, moveVector, clickPath, ACTION_DASH, ACTION_REVEAL, ACTION_FREEZE } from './input.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createState(seed);
const renderer = createRenderer(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  stageShot(name, state);
  let painted = 0;
  function paint() {
    draw(renderer, state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (action, world) => {
    if (action === 'pointer') {
      if (world.button) {
        if (world.button === 'reveal') handleAction(state, ACTION_REVEAL, input);
        if (world.button === 'dash') handleAction(state, ACTION_DASH, input);
        if (world.button === 'freeze') handleAction(state, ACTION_FREEZE, input);
        if (world.button === 'key') announce('Keys open locked doors when you walk up to them.');
      } else if (world.tile) {
        handleClick(state, world.tile);
      }
      return;
    }
    handleAction(state, action, input);
  }, (x, y) => toWorld(renderer, x, y));

  window.addEventListener('resize', () => resize(renderer));

  let screen = state.screen;
  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (state.screen !== screen) {
      screen = state.screen;
      if (screen === SCREEN_TITLE) announce('Lantern Hollow. Press Enter to begin.');
      if (screen === SCREEN_PLAY) announce('Playing.');
    }
    if (state.screen === SCREEN_PLAY || state.screen === 'card') {
      accumulator += frameDt;
      while (accumulator >= STEP) {
        const move = moveVector(input);
        stepWorld(state, move, STEP);
        accumulator -= STEP;
      }
    }
    draw(renderer, state);
    requestAnimationFrame(frame);
  }
  announce('Lantern Hollow. Press Enter to begin.');
  requestAnimationFrame(frame);
  void BEST_KEY;
}

if (shot) runShot(shot);
else runGame();
