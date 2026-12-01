export type Tab = 'combat' | 'summon' | 'heroes' | 'team' | 'quests';

export interface View {
  el: HTMLElement;
  destroy?: () => void;
}

export interface Ctx {
  go: (tab: Tab) => void;
}
