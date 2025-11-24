import { User } from "./types";

const mockUsers: Record<number, User> = {
  1: { id: 1, name: "John Doe", email: "john@example.com" },
  2: { id: 2, name: "Jane Smith", email: "jane@example.com" },
  3: { id: 3, name: "Alice Johnson", email: "alice@example.com" },
};

export const getUser = (id: number): User | null => mockUsers[id] ?? null;

export const upsertUser = (user: User): User => {
  mockUsers[user.id] = user;
  return mockUsers[user.id];
};

export const createUser = (payload: Omit<User, "id"> & { id?: number }): User => {
  const ids = Object.keys(mockUsers).map(Number);
  const computedId = ids.length ? Math.max(...ids) + 1 : 1;
  const nextId = payload.id ?? computedId;
  const newUser: User = {
    id: nextId,
    name: payload.name,
    email: payload.email,
  };
  return upsertUser(newUser);
};

export const getAllUsers = (): User[] => Object.values(mockUsers);

