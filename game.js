/** 品红肉鸽 — Phaser 3 · SD chibi 统一立绘 */

const W = 960;
const H = 600;
const TILE = 48;
const COLS = 18;
const ROWS = 11;

const BUFFS = [
  { id: 'hp', title: '坚韧', desc: '最大生命 +2 并回满', apply: (s) => { s.maxHp += 2; s.hp = s.maxHp; } },
  { id: 'atk', title: '锋刃', desc: '攻击力 +1', apply: (s) => { s.atk += 1; } },
  { id: 'spd', title: '疾步', desc: '移动速度 +20%', apply: (s) => { s.speed *= 1.2; } },
  { id: 'regen', title: '回复', desc: '立刻回复 3 点生命', apply: (s) => { s.hp = Math.min(s.maxHp, s.hp + 3); } },
];

const state = {
  hp: 5,
  maxHp: 5,
  atk: 1,
  speed: 180,
  gold: 0,
  floor: 1,
};

function hud() {
  const hp = document.getElementById('hp');
  const floor = document.getElementById('floor');
  const gold = document.getElementById('gold');
  if (hp) hp.textContent = `HP ${state.hp}/${state.maxHp}`;
  if (floor) floor.textContent = `B${state.floor}`;
  if (gold) gold.textContent = `金 ${state.gold}`;
}

function showDead(msg) {
  const el = document.getElementById('deadOverlay');
  const m = document.getElementById('deadMsg');
  if (m) m.textContent = msg;
  if (el) {
    el.hidden = false;
    el.classList.remove('hidden');
  }
}

function hideOverlays() {
  for (const id of ['pickOverlay', 'deadOverlay']) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.hidden = true;
    el.classList.add('hidden');
  }
}

function showPick(onPick) {
  const el = document.getElementById('pickOverlay');
  const box = document.getElementById('pickChoices');
  if (!el || !box) return;
  if (!el.hidden && !el.classList.contains('hidden') && box.childElementCount > 0) return;
  const picks = [...BUFFS].sort(() => Math.random() - 0.5).slice(0, 3);
  box.innerHTML = '';
  for (const b of picks) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.innerHTML = `<strong>${b.title}</strong>${b.desc}`;
    btn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      b.apply(state);
      hud();
      hideOverlays();
      onPick();
    });
    box.appendChild(btn);
  }
  el.hidden = false;
  el.classList.remove('hidden');
}

function genRoom() {
  const map = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  for (let y = 1; y < ROWS - 1; y++) {
    for (let x = 1; x < COLS - 1; x++) map[y][x] = 0;
  }
  // pillars
  const pillars = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < pillars; i++) {
    const x = 2 + Math.floor(Math.random() * (COLS - 4));
    const y = 2 + Math.floor(Math.random() * (ROWS - 4));
    map[y][x] = 1;
  }
  // door at right
  const doorY = Math.floor(ROWS / 2);
  map[doorY][COLS - 1] = 2;
  map[doorY][COLS - 2] = 0;
  return { map, doorY };
}

class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    this.load.spritesheet('hero', 'assets/hero-sheet.png', { frameWidth: 128, frameHeight: 128 });
    this.load.spritesheet('slime', 'assets/slime-sheet.png', { frameWidth: 96, frameHeight: 96 });
    this.load.spritesheet('bat', 'assets/bat-sheet.png', { frameWidth: 96, frameHeight: 96 });
    this.load.image('potion', 'assets/potion.png');
    this.load.image('chest', 'assets/chest.png');
  }
  create() {
    this.anims.create({
      key: 'hero-idle',
      frames: [{ key: 'hero', frame: 0 }],
      frameRate: 1,
    });
    this.anims.create({
      key: 'hero-walk',
      frames: this.anims.generateFrameNumbers('hero', { start: 1, end: 2 }),
      frameRate: 7,
      repeat: -1,
    });
    this.anims.create({
      key: 'hero-attack',
      frames: this.anims.generateFrameNumbers('hero', { start: 3, end: 5 }),
      frameRate: 12,
      repeat: 0,
    });
    this.anims.create({
      key: 'slime-idle',
      frames: this.anims.generateFrameNumbers('slime', { start: 0, end: 1 }),
      frameRate: 4,
      repeat: -1,
    });
    this.anims.create({
      key: 'bat-fly',
      frames: this.anims.generateFrameNumbers('bat', { start: 0, end: 1 }),
      frameRate: 8,
      repeat: -1,
    });
    this.scene.start('Dungeon');
  }
}

class Dungeon extends Phaser.Scene {
  constructor() { super('Dungeon'); }

  init() {
    this.cleared = false;
    this.doorOpen = false;
    this.picking = false;
    this.attackCd = 0;
    this.hurtCd = 0;
    this.attacking = false;
  }

  create() {
    hideOverlays();
    hud();
    this.cameras.main.setBackgroundColor('#14101c');

    const { map, doorY } = genRoom();
    this.map = map;
    this.doorY = doorY;
    this.walls = this.physics.add.staticGroup();
    this.door = null;

    const g = this.add.graphics();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const px = x * TILE;
        const py = y * TILE;
        const cell = map[y][x];
        if (cell === 1) {
          g.fillStyle(0x2a2436, 1);
          g.fillRect(px, py, TILE, TILE);
          g.lineStyle(1, 0x3d3450, 1);
          g.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
          const wall = this.walls.create(px + TILE / 2, py + TILE / 2, null);
          wall.setSize(TILE, TILE).setVisible(false).refreshBody();
        } else if (cell === 2) {
          g.fillStyle(0x1e3a2f, 1);
          g.fillRect(px, py, TILE, TILE);
          this.door = this.add.rectangle(px + TILE / 2, py + TILE / 2, TILE - 8, TILE - 8, 0x3d8b6e, 0.35)
            .setStrokeStyle(2, 0x6ed9a8);
          this.physics.add.existing(this.door, true);
          this.doorOpen = false;
          this.door.setAlpha(0.25);
        } else {
          const shade = ((x + y) % 2 === 0) ? 0x1c1726 : 0x181322;
          g.fillStyle(shade, 1);
          g.fillRect(px, py, TILE, TILE);
        }
      }
    }

    this.player = this.physics.add.sprite(TILE * 2.5, TILE * (ROWS / 2), 'hero', 0);
    this.player.setDisplaySize(56, 56);
    this.player.setCollideWorldBounds(true);
    this.player.body.setSize(48, 56).setOffset(40, 48);
    this.player.play('hero-idle');
    this.physics.add.collider(this.player, this.walls);

    this.enemies = this.physics.add.group();
    this.spawnEnemies();

    this.pickups = this.physics.add.group();
    this.physics.add.overlap(this.player, this.pickups, (_p, item) => this.takePickup(item));
    this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.touchEnemy(e));

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D');

    this.floorText = this.add.text(12, 8, `第 ${state.floor} 层`, {
      fontFamily: 'Segoe UI, Microsoft YaHei, sans-serif',
      fontSize: '16px',
      color: '#f3e9d7',
    }).setScrollFactor(0).setDepth(20);

    this.events.once('shutdown', () => {
      this.enemies.clear(true, true);
    });
  }

  spawnEnemies() {
    const n = 2 + Math.min(4, state.floor);
    for (let i = 0; i < n; i++) {
      let x; let y; let tries = 0;
      do {
        x = 4 + Math.floor(Math.random() * (COLS - 6));
        y = 2 + Math.floor(Math.random() * (ROWS - 4));
        tries++;
      } while (this.map[y][x] !== 0 && tries < 40);

      const kind = Math.random() < 0.55 ? 'slime' : 'bat';
      const e = this.enemies.create(x * TILE + TILE / 2, y * TILE + TILE / 2, kind, 0);
      e.setDisplaySize(kind === 'slime' ? 44 : 48, kind === 'slime' ? 44 : 48);
      e.play(kind === 'slime' ? 'slime-idle' : 'bat-fly');
      e.setData('hp', kind === 'slime' ? 2 + Math.floor(state.floor / 2) : 1 + Math.floor(state.floor / 3));
      e.setData('kind', kind);
      e.setData('dmg', kind === 'slime' ? 1 : 1);
      e.setData('speed', kind === 'slime' ? 55 + state.floor * 4 : 90 + state.floor * 6);
      e.body.setCollideWorldBounds(true);
      this.physics.add.collider(e, this.walls);
    }
  }

  takePickup(item) {
    const t = item.getData('type');
    if (t === 'potion') {
      state.hp = Math.min(state.maxHp, state.hp + 2);
      hud();
    } else if (t === 'chest') {
      state.gold += 5 + state.floor * 2;
      hud();
    }
    item.destroy();
  }

  touchEnemy(e) {
    if (!e.active || this.hurtCd > 0) return;
    state.hp -= e.getData('dmg') || 1;
    this.hurtCd = 0.7;
    this.player.setTint(0xff6666);
    this.time.delayedCall(120, () => this.player.clearTint());
    hud();
    if (state.hp <= 0) {
      state.hp = 0;
      hud();
      this.physics.pause();
      showDead(`你倒在 B${state.floor}，金币 ${state.gold}`);
    }
  }

  tryAttack() {
    if (this.attackCd > 0) return;
    const px = this.player.x;
    const py = this.player.y;
    const facing = this.player.flipX ? -1 : 1;
    let hit = false;
    this.enemies.getChildren().forEach((e) => {
      if (!e.active) return;
      const dx = e.x - px;
      const dy = e.y - py;
      const dist = Math.hypot(dx, dy);
      const inFront = dist < 70 && (dx === 0 || Math.sign(dx) === facing);
      if (inFront || dist < 48) {
        const hp = e.getData('hp') - state.atk;
        e.setData('hp', hp);
        e.setTint(0xffaaaa);
        this.time.delayedCall(80, () => e.clearTint());
        hit = true;
        if (hp <= 0) {
          if (Math.random() < 0.35) {
            const drop = Math.random() < 0.5 ? 'potion' : 'chest';
            const item = this.pickups.create(e.x, e.y, drop);
            item.setDisplaySize(drop === 'potion' ? 28 : 34, drop === 'potion' ? 28 : 34);
            item.setData('type', drop);
          }
          e.destroy();
        }
      }
    });
    if (hit) {
      this.attackCd = 0.45;
      this.attacking = true;
      this.player.play('hero-attack');
      this.player.once('animationcomplete-hero-attack', () => {
        this.attacking = false;
        if (!this.player.active || this.picking) return;
        const moving = this.player.body.velocity.length() > 10;
        this.player.play(moving ? 'hero-walk' : 'hero-idle');
      });
    }
  }

  openDoorRewards() {
    if (this.cleared) return;
    this.cleared = true;
    this.doorOpen = true;
    if (this.door) this.door.setAlpha(1);
    this.add.text(W / 2, 36, '房间已清空 · 进右侧门', {
      fontFamily: 'Segoe UI, Microsoft YaHei, sans-serif',
      fontSize: '18px',
      color: '#6ed9a8',
    }).setOrigin(0.5).setDepth(20);
  }

  nextFloor() {
    if (this.picking) return;
    this.picking = true;
    this.player.setVelocity(0, 0);
    this.physics.pause();
    showPick(() => {
      state.floor += 1;
      hud();
      this.picking = false;
      this.scene.restart();
    });
  }

  update(_t, dt) {
    if (state.hp <= 0 || this.picking) return;
    const sec = dt / 1000;
    this.attackCd = Math.max(0, this.attackCd - sec);
    this.hurtCd = Math.max(0, this.hurtCd - sec);

    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) vx = -1;
    else if (this.cursors.right.isDown || this.keys.D.isDown) vx = 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) vy = -1;
    else if (this.cursors.down.isDown || this.keys.S.isDown) vy = 1;
    if (vx && vy) { vx *= 0.707; vy *= 0.707; }
    this.player.setVelocity(vx * state.speed, vy * state.speed);
    if (vx < 0) this.player.setFlipX(true);
    if (vx > 0) this.player.setFlipX(false);

    if (!this.attacking) {
      const moving = Math.abs(vx) + Math.abs(vy) > 0;
      const key = moving ? 'hero-walk' : 'hero-idle';
      if (this.player.anims.currentAnim?.key !== key) {
        this.player.play(key, true);
      }
    }

    this.tryAttack();

    this.enemies.getChildren().forEach((e) => {
      if (!e.active) return;
      const ang = Phaser.Math.Angle.Between(e.x, e.y, this.player.x, this.player.y);
      const spd = e.getData('speed');
      e.setVelocity(Math.cos(ang) * spd, Math.sin(ang) * spd);
      if (e.getData('kind') === 'bat') e.setFlipX(this.player.x < e.x);
    });

    if (!this.cleared && this.enemies.countActive(true) === 0) this.openDoorRewards();

    if (this.cleared && !this.picking && this.door && this.player.x > (COLS - 1.6) * TILE) {
      this.nextFloor();
    }
  }
}

document.getElementById('restartBtn')?.addEventListener('click', () => {
  Object.assign(state, { hp: 5, maxHp: 5, atk: 1, speed: 180, gold: 0, floor: 1 });
  hideOverlays();
  hud();
  const game = window.__rogueGame;
  if (game) {
    game.scene.stop('Dungeon');
    game.scene.start('Dungeon');
  }
});

hud();

window.__rogueGame = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: '#14101c',
  physics: {
    default: 'arcade',
    arcade: { gravity: { y: 0 }, debug: false },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [Boot, Dungeon],
});
