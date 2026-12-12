// 可玩主角登记表：外观（精灵表）+ 数值差异
export const HEROES = {
  fox: {
    id: 'fox',
    name: '苔灯狐',
    tag: '均衡 · 三段锤',
    scale: 1.5,
    hp: 40,
    dmgMul: 1,
    dashCdMul: 1,
    sheets: {
      idle: 'foxyIdle', run: 'foxyRun', jump: 'foxyJump', fall: 'foxyJump',
      dash: 'foxyRoll', wall: 'foxyWall', dead: 'foxyDizzy', hurt: 'foxyHurt',
    },
    attackSheet: null,
  },
  heroine: {
    id: 'heroine',
    name: '桥畔少女',
    tag: '敏捷 · 长刃',
    scale: 1,
    hp: 32,
    dmgMul: 1.3,
    dashCdMul: 0.68,
    sheets: {
      idle: 'heroineIdle', run: 'heroineRun', jump: 'heroineJump', fall: 'heroineJump',
      dash: 'heroineRun', wall: 'heroineJump', dead: 'heroineIdle', hurt: 'heroineIdle',
    },
    attackSheet: 'heroineAttack',
  },
};

export const HERO_LIST = Object.values(HEROES);

export function getHero(id) {
  return HEROES[id] || HEROES.fox;
}
