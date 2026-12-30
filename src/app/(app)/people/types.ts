export interface Person {
  id: string; name: string; relation: string | null; note: string | null; aliases: string[]; mentions: number;
  first_seen: string | null; last_seen: string | null; platforms: string[]; categories: string[]; hidden: boolean;
}
export const PERSON_COLUMNS = "id,name,relation,note,aliases,mentions,first_seen,last_seen,platforms,categories,hidden";
export const RELATIONS = ["Friend", "Best friend", "Family", "Partner", "Coworker", "Classmate", "Roommate", "Mentor"];
export const MENTIONS_PAGE = 12;
