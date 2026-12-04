export interface ICreateStaffPayload {
  name: string;
  email: string;
  password: string;
  phone: string;
}

export interface IUpdateStaffPayload {
  name?: string;
  email?: string;
  phone?: string;
}

export interface IUpdateStaffStatusPayload {
  status: "ACTIVE" | "BLOCKED";
}
