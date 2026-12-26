export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  page_size: number;
};

export type Skill = {
  id: string;
  name: string;
  category: string;
  description: string | null;
};

export type SkillInput = Omit<Skill, "id">;

export type Zone = {
  id: string;
  name: string;
  is_active: boolean;
};
