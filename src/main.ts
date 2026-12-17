import './styles/main.css';
import { supportsWebGL2 } from './core/DeviceDetector';
import { SceneManager } from './core/SceneManager';
import { MainInterface } from './ui/MainInterface';

const root = document.querySelector('#app');
if (!(root instanceof HTMLElement)) throw new Error('缺少应用根节点');
root.replaceChildren();

const ui = new MainInterface(root);
let scene: SceneManager | null = null;

ui.onOpenGift(() => {
  if (scene) scene.openGift();
  else ui.showCard();
});

ui.onCloseCard(() => {
  ui.hideCard();
  scene?.closeCard();
});

const fallbackCopy = '当前浏览器不支持 WebGL2，已切换为轻量模式。你仍可以开启这份圣诞祝福。';

try {
  if (!supportsWebGL2()) {
    ui.showFallback(fallbackCopy);
  } else {
    scene = new SceneManager(ui);
  }
} catch (error) {
  console.error(error);
  scene?.dispose();
  scene = null;
  ui.showFallback('WebGL 初始化失败，已切换为轻量模式。你仍可以开启这份圣诞祝福。');
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    scene?.dispose();
    scene = null;
  });
}
