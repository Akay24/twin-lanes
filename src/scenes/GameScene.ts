import { addAmbientBackdrop, burstFX } from '../ui/GameFX';
import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { GAME_CONSTANTS, GameState, PALETTE, SCENES } from '../config/constants';
import { platformAdapter } from '../platform';
import { saveManager } from '../storage/SaveManager';
import { formatScore, getTextResolution } from '../utils/helpers';

interface Cone { road: 0 | 1; lane: 0 | 1; y: number; }

export class GameScene extends Phaser.Scene {
  private gameState: GameState = 'PLAYING';
  private gfx!: Phaser.GameObjects.Graphics;
  private scoreText!: Phaser.GameObjects.Text;
  private laneState: 0 | 1 = 0; // 0 = outer lanes, 1 = inner lanes (mirrored!)
  private cones: Cone[] = [];
  private score = 0;
  private spawnT = 0;
  private speed = 280;
  private stripeOff = 0;

  constructor() { super(SCENES.GAME); }

  public create(): void {
    this.cameras.main.setBackgroundColor(PALETTE.bgDeep);
    addAmbientBackdrop(this, PALETTE.accent, 14);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { if (this.gameState === 'PLAYING') burstFX(this, p.x, p.y, PALETTE.accent, 12); });
    this.gameState = 'PLAYING'; this.laneState = 0; this.cones = []; this.score = 0; this.spawnT = 0; this.speed = 280;
    this.gfx = this.add.graphics().setDepth(5);
    this.scoreText = this.add.text(this.scale.width / 2, 30, '0', { fontFamily: GAME_CONSTANTS.FONT_FAMILY, fontSize: '40px', fontStyle: 'bold', color: PALETTE.textPrimary }).setOrigin(0.5, 0).setResolution(getTextResolution()).setDepth(20);
    const swap = () => { if (this.gameState === 'PLAYING') { audioManager.unlock(); this.laneState = this.laneState === 0 ? 1 : 0; audioManager.playFlip(this.laneState === 1); } };
    this.input.on('pointerdown', swap);
    const onKey = (e: KeyboardEvent) => { if (e.repeat) return; if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); swap(); } else if (e.code === 'Escape' || e.code === 'KeyP') this.togglePause(); else if (e.code === 'KeyM') audioManager.toggleMute(); };
    window.addEventListener('keydown', onKey, { passive: false });
    this.events.once('shutdown', () => { this.input.off('pointerdown', swap); window.removeEventListener('keydown', onKey); });
    audioManager.unlock();     const pBtn = this.add.text(this.scale.width - 22, 22, '❚❚', {
      fontFamily: GAME_CONSTANTS.FONT_FAMILY, fontSize: '18px', fontStyle: 'bold',
      color: '#f8fafc', backgroundColor: '#00000066', padding: { x: 10, y: 6 },
    }).setOrigin(1, 0).setResolution(getTextResolution()).setDepth(35).setInteractive({ useHandCursor: true });
    pBtn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.togglePause();
    });
    platformAdapter.reportGameStart(); this.publish();
  }

  private togglePause(): void { if (this.gameState !== 'PLAYING') return; this.gameState = 'PAUSED'; this.scene.pause(); this.scene.launch(SCENES.PAUSE); }
  public resumeFromPause(): void { if (this.gameState !== 'PAUSED') return; this.gameState = 'PLAYING'; this.scene.resume(); }
  private fail(): void {
    if (this.gameState === 'GAME_OVER') return;
    this.gameState = 'GAME_OVER'; audioManager.playCrash(); this.cameras.main.shake(180, 0.012);
    const isNewBest = saveManager.recordRun(Math.floor(this.score), Math.floor(this.score), 0);
    platformAdapter.reportScore(Math.floor(this.score));
    this.time.delayedCall(250, () => this.scene.launch(SCENES.GAME_OVER, { score: Math.floor(this.score), bestScore: saveManager.getBestScore(), isNewBest }));
    this.publish();
  }
  private publish(): void { (window as unknown as Record<string, unknown>).__TWIN_LANES__ = { state: this.gameState, score: Math.floor(this.score), laneState: this.laneState }; }

  public update(_t: number, delta: number): void {
    if (this.gameState !== 'PLAYING') return;
    const dt = Math.min(0.05, delta / 1000);
    const { width, height } = this.scale;
    this.speed = Math.min(540, this.speed + dt * 7.5);
    this.score += dt * 10;
    this.stripeOff = (this.stripeOff + this.speed * dt) % 48;

    this.spawnT += dt;
    if (this.spawnT >= Math.max(0.55, 1.08 - this.score * 0.0018)) {
      this.spawnT = 0;
      // Always spawn a fair wave (outer OR inner on one or both roads so a swap always saves you)
      const safeOuter = Math.random() < 0.5;
      const road: 0 | 1 = Math.random() < 0.5 ? 0 : 1;
      const coneLane: 0 | 1 = safeOuter ? 1 : 0;
      this.cones.push({ road, lane: coneLane, y: -30 });
    }

    const roadW = Math.min(148, width * 0.34);
    const gap = Math.min(36, width * 0.06);
    const leftRoadX = width / 2 - gap / 2 - roadW;
    const rightRoadX = width / 2 + gap / 2;
    const carY = height * 0.76;

    const carLaneLeft: 0 | 1 = this.laneState === 0 ? 0 : 1;
    const carLaneRight: 0 | 1 = this.laneState === 0 ? 1 : 0;

    const alive: Cone[] = [];
    for (const c of this.cones) {
      c.y += this.speed * dt;
      const hitLane = c.road === 0 ? carLaneLeft : carLaneRight;
      if (c.lane === hitLane && Math.abs(c.y - carY) < 30) { this.fail(); return; }
      if (c.y < height + 50) alive.push(c);
    }
    this.cones = alive;

    const g = this.gfx; g.clear();
    
    for (const rx of [leftRoadX, rightRoadX]) {
      g.fillStyle(PALETTE.panel, 1).fillRect(rx, 0, roadW, height);
      g.lineStyle(3, 0x334155, 0.9).lineBetween(rx, 0, rx, height).lineBetween(rx + roadW, 0, rx + roadW, height);
      g.lineStyle(2, 0x64748b, 0.6);
      for (let y = -48 + this.stripeOff; y < height + 48; y += 48) g.lineBetween(rx + roadW / 2, y, rx + roadW / 2, y + 24);
    }
    for (const c of this.cones) {
      const rx = c.road === 0 ? leftRoadX : rightRoadX;
      const cx = rx + (c.lane === 0 ? roadW * 0.25 : roadW * 0.75);
      g.fillStyle(PALETTE.danger, 1).fillTriangle(cx, c.y - 16, cx - 14, c.y + 12, cx + 14, c.y + 12);
    }
    const lx = leftRoadX + (carLaneLeft === 0 ? roadW * 0.25 : roadW * 0.75);
    const rx = rightRoadX + (carLaneRight === 0 ? roadW * 0.25 : roadW * 0.75);
    g.fillStyle(PALETTE.accent, 1).fillRoundedRect(lx - 15, carY - 24, 30, 48, 8);
    g.fillStyle(0xf8fafc, 1).fillRoundedRect(rx - 15, carY - 24, 30, 48, 8);
    this.scoreText.setText(formatScore(this.score));
    this.publish();
  }
}
