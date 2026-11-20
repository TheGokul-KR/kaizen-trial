function pagination(query, defaultLimit = 50) {
  const integer = (value, fallback, max) => {
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : fallback;
  };
  const page = integer(query.page, 1, 100_000);
  const limit = integer(query.limit, defaultLimit, 100);
  return { limit, skip: (page - 1) * limit };
}

module.exports = pagination;
