import '@fontsource-variable/onest';
import '@fontsource-variable/unbounded';
import './ui/style.css';
import { Game } from './game/Game';

const canvas = document.getElementById('view') as HTMLCanvasElement, root = document.getElementById('ui')!;
try {
  const game = new Game(canvas, root);
  if (import.meta.env.DEV) (window as unknown as { metro: Game }).metro = game;
  game.load().catch((e: unknown) => { console.error(e); game.ui.fail('Не получилось запустить прогулку. Обновите страницу или попробуйте Chrome, Edge или Firefox.'); });
} catch (e) {
  console.error(e);
  root.textContent = 'Браузеру не удалось включить трёхмерную графику (WebGL 2). Обновите браузер или включите аппаратное ускорение в его настройках.';
  root.style.cssText = 'color:#fff;font:18px system-ui;display:grid;place-items:center;padding:10vw;text-align:center';
}
