// Turns "Full Stack Web Development" into "full-stack-web-development".
// Used whenever a program/course is created without an explicit slug.
function slugify(text) {
    return String(text)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

// Appends -2, -3, ... until `exists(candidate)` (an async check against the
// DB) returns false. Keeps slug collisions from crashing a create call with
// a raw Prisma unique-constraint error.
async function uniqueSlug(baseText, exists) {
    const base = slugify(baseText) || "item";
    let candidate = base;
    let suffix = 2;

    while (await exists(candidate)) {
        candidate = `${base}-${suffix}`;
        suffix += 1;
    }

    return candidate;
}

module.exports = { slugify, uniqueSlug };
