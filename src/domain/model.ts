export type Tone = "teal" | "amber" | "violet" | "blue";
export type PartnerPair = [string, string];
export type PartnerResult = {
  pair: PartnerPair;
  together: number;
  periods: number;
  missed: { date: string; start: string; end: string; reason: string }[];
};
export type Doctor = {
  id: string;
  name: string;
  contact: string;
  specialty: string;
  active: boolean;
  unavailable: string[];
  weekdaysOff: number[];
};
export type Shift = {
  id: string;
  name: string;
  start: string;
  end: string;
  count: number;
  tone: Tone;
  night: boolean;
  offSite?: boolean;
};
export type Holiday = { date: string; name: string };
export type Slot = {
  id: string;
  date: string;
  name: string;
  start: string;
  end: string;
  a: number;
  b: number;
  doctor: string;
  holiday: string;
  night: boolean;
  offSite?: boolean;
  tone: Tone;
};
export type Roster = {
  id: string;
  start: string;
  end: string;
  rest: number;
  doctorIds: string[];
  slots: Slot[];
  names: Record<string, string>;
  partnerResults?: PartnerResult[];
};
export type Data = {
  sample?: boolean;
  partnerPairs?: PartnerPair[];
  doctors: Doctor[];
  shifts: Shift[];
  holidays: Holiday[];
  history: Roster[];
  draft: Roster | null;
  rest: number;
};
export type Plan = Pick<Roster, "start" | "end" | "doctorIds" | "rest">;
export interface RosterRepository {
  load(): Promise<Data>;
  save(before: Data, after: Data): Promise<void>;
}
