// req.params.id / req.body.*_id arrive as strings from JSON/URL params.
// BigInt() throws a SyntaxError on anything non-numeric (e.g. "abc"), which
// would otherwise surface as a misleading 500 — this turns that into null so
// callers can return a clean 400 instead.
const parseId = (value) => {
    try {
        return BigInt(value);
    } catch {
        return null;
    }
};

module.exports = { parseId };
