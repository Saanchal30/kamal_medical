import { AppError } from "../../utils/appError.js";
import type {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from "./auth.schema.js";
import type { PublicUser } from "./auth.types.js";
import { hashPassword, signAuthToken, verifyPassword } from "./auth.utils.js";
import { UserModel, toPublicUser } from "./user.model.js";

// Precomputed valid bcrypt hash used when an email is not found to keep timing uniform.
const DUMMY_BCRYPT_HASH =
  "$2a$10$CwTycUXWue0Thq9StjUM0uJ8uX9b7P5lZ/1m5C0N0R8p9E4oF7u6W";

export async function registerUser(input: RegisterInput): Promise<{
  user: PublicUser;
  token: string;
}> {
  const existing = await UserModel.findOne({ email: input.email }).lean();
  if (existing) {
    throw AppError.conflict("An account with this email already exists.");
  }

  const passwordHash = await hashPassword(input.password);

  const created = await UserModel.create({
    name: input.name,
    email: input.email,
    phone: input.phone ?? null,
    passwordHash,
    role: "CUSTOMER",
    status: "ACTIVE",
    tokenVersion: 0,
  });

  const token = signAuthToken({
    sub: created._id.toString(),
    role: created.role,
    tokenVersion: created.tokenVersion,
  });

  return {
    user: toPublicUser(created),
    token,
  };
}

export async function loginUser(input: LoginInput): Promise<{
  user: PublicUser;
  token: string;
}> {
  const user = await UserModel.findOne({ email: input.email }).select(
    "+passwordHash"
  );

  if (!user) {
    await verifyPassword(input.password, DUMMY_BCRYPT_HASH);
    throw AppError.unauthorized("Invalid email or password.");
  }

  const passwordMatches = await verifyPassword(
    input.password,
    user.passwordHash
  );
  if (!passwordMatches) {
    throw AppError.unauthorized("Invalid email or password.");
  }

  if (user.status === "SUSPENDED") {
    throw AppError.forbidden("This account has been suspended.");
  }

  const token = signAuthToken({
    sub: user._id.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  return {
    user: toPublicUser(user),
    token,
  };
}

export async function getUserById(userId: string): Promise<PublicUser> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw AppError.unauthorized("Authentication required.");
  }
  if (user.status === "SUSPENDED") {
    throw AppError.unauthorized("This account has been suspended.");
  }
  return toPublicUser(user);
}

export async function updateUserProfile(
  userId: string,
  input: UpdateProfileInput
): Promise<PublicUser> {
  const allowedUpdates: Partial<{
    name: string;
    phone: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
  }> = {};

  if (input.name !== undefined) allowedUpdates.name = input.name;
  if (input.phone !== undefined) allowedUpdates.phone = input.phone;
  if (input.address !== undefined) allowedUpdates.address = input.address;
  if (input.city !== undefined) allowedUpdates.city = input.city;
  if (input.state !== undefined) allowedUpdates.state = input.state;
  if (input.pincode !== undefined) allowedUpdates.pincode = input.pincode;

  const updated = await UserModel.findOneAndUpdate(
    { _id: userId, status: "ACTIVE" },
    { $set: allowedUpdates },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw AppError.unauthorized("Authentication required.");
  }

  return toPublicUser(updated);
}

export async function changeUserPassword(
  userId: string,
  input: ChangePasswordInput
): Promise<{ user: PublicUser; token: string }> {
  const user = await UserModel.findOne({
    _id: userId,
    status: "ACTIVE",
  }).select("+passwordHash");

  if (!user) {
    throw AppError.unauthorized("Authentication required.");
  }

  const matches = await verifyPassword(
    input.currentPassword,
    user.passwordHash
  );
  if (!matches) {
    throw AppError.badRequest("Current password is incorrect.");
  }

  user.passwordHash = await hashPassword(input.newPassword);
  user.tokenVersion += 1;
  await user.save();

  const token = signAuthToken({
    sub: user._id.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  return {
    user: toPublicUser(user),
    token,
  };
}
