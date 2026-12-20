import { User, UserDocument } from "../modules/users/users.model";
import { AppError } from "../utils/error";
import { HTTP_STATUS_CODE } from "../utils/http-status-code";

interface EnsureUserExistsOptions {
  message?: string;
  statusCode?: number;
  select?: string;
}

export const ensureUserDoesNotExist = async (email: string) => {
  const existingUser = await User.findOne({
    email,
  });

  if (existingUser) {
    throw new AppError("User already exists", HTTP_STATUS_CODE.CONFLICT);
  }
};

export const findUserByEmail = async (
  email: string,
  { message, statusCode, select }: EnsureUserExistsOptions = {},
) => {
  const query = User.findOne({ email });
  if (select) query.select(select);
  const user = await query;

  if (!user) {
    throw new AppError(
      message ?? "User not found.",
      statusCode ?? HTTP_STATUS_CODE.NOT_FOUND,
    );
  }

  return user;
};

export const cleanUserData = (user: UserDocument) => {
  const data = {
    first_name: user.first_name,
    last_name: user.last_name,
    role: user.role,
    email: user.email,
    image: user.image,
    _id: user._id,
  };

  return data;
};
