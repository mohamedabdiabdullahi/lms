const prisma = require("../config/prisma");

// Graduation rule: a participant has completed a program once every
// *required* topic (topics.is_required) in every *published* course of
// that program has a topic_progress row with completed_at set for them.
//
// The schema also has graduation_requirements (name/requirement_type/
// target_value), but requirement_type is a free-form string with no
// defined set of values or combination logic — nothing in this codebase
// gives it meaning. Rather than invent semantics for it, completion is
// computed directly from required-topic progress, which is the one
// completion signal the schema unambiguously defines and this app already
// populates (see learningController.js's updateProgress).
async function computeGraduation(userId, programId) {
    const courses = await prisma.courses.findMany({
        where: { program_id: programId, status: "published" },
        include: {
            course_units: {
                where: { status: "active" },
                include: {
                    topics: { where: { status: "active", is_required: true }, select: { id: true } }
                }
            }
        }
    });

    const requiredTopicIds = courses.flatMap((c) => c.course_units.flatMap((u) => u.topics.map((t) => t.id)));
    const totalRequired = requiredTopicIds.length;

    const completedRequired = totalRequired > 0
        ? await prisma.topic_progress.count({
            where: { user_id: userId, topic_id: { in: requiredTopicIds }, completed_at: { not: null } }
        })
        : 0;

    const percent = totalRequired > 0 ? Number(((completedRequired / totalRequired) * 100).toFixed(2)) : 0;
    const eligible = totalRequired > 0 && completedRequired === totalRequired;

    return { percent, eligible, totalRequired, completedRequired, courseCount: courses.length };
}

// Recomputes and upserts the participant_graduation snapshot. Only
// completion_percent/eligible are refreshed — approval fields are left
// alone so re-checking progress never silently un-graduates someone.
async function upsertGraduationRecord(userId, programId) {
    const { percent, eligible } = await computeGraduation(userId, programId);

    return prisma.participant_graduation.upsert({
        where: { user_id_program_id: { user_id: userId, program_id: programId } },
        update: { completion_percent: percent, eligible },
        create: { user_id: userId, program_id: programId, completion_percent: percent, eligible, status: "in_progress" }
    });
}

module.exports = { computeGraduation, upsertGraduationRecord };
