export const hasExpired = (expiryDate: Date | null | undefined): boolean => {
  if (!expiryDate) return true;

  return Date.now() >= expiryDate.getTime();
};

export const dateDiff = (date: Date | null | undefined) => {
  if (!date) return undefined;

  return Date.now() - date.getSeconds();
};
