// Prisma returns BigInt for every UnsignedBigInt column (id, role_id, and
// most foreign keys across this schema), and Express's res.json() cannot
// serialize BigInt on its own — it throws "Do not know how to serialize a
// BigInt". Route handlers must convert those fields to strings before
// calling res.json(). This helper centralizes that for user records instead
// of hand-converting id/role_id in every controller.

// Accepts a user record that may include the `roles` relation (either the
// full relation via `include`, or `{ select: { name: true } }`), and
// returns a flat, JSON-safe object with a `role` string instead of a
// nested `roles` object.
function serializeUser(user) {
    if (!user) return user;

    const { roles, password_hash, ...rest } = user;

    return {
        ...rest,
        id: user.id?.toString(),
        role_id: user.role_id?.toString(),
        role: roles?.name ?? null
    };
}

function serializeRole(role) {
    if (!role) return role;

    return {
        ...role,
        id: role.id?.toString()
    };
}

// Accepts a program record that may include `courses` (array, for the
// admin detail view) and/or `_count: { select: { courses: true } }` (for
// list views that just need a count). `created_by` may also be expanded
// via `include: { users: { select: { first_name, last_name } } }`.
function serializeProgram(program) {
    if (!program) return program;

    const { courses, users, _count, ...rest } = program;

    const serialized = {
        ...rest,
        id: program.id?.toString(),
        created_by: program.created_by?.toString() ?? null
    };

    if (users !== undefined) {
        serialized.created_by_name = users ? `${users.first_name} ${users.last_name}` : null;
    }

    if (courses !== undefined) {
        serialized.courses = courses.map(serializeCourse);
    }

    if (_count !== undefined) {
        serialized.course_count = _count.courses ?? 0;
    }

    return serialized;
}

// Accepts a course record that may include `programs` (`{ select: { name,
// slug } }`) and/or `users` as the instructor (`{ select: { first_name,
// last_name } }`), plus an optional `_count: { select: { course_units } }`.
function serializeCourse(course) {
    if (!course) return course;

    const { programs, users, _count, ...rest } = course;

    const serialized = {
        ...rest,
        id: course.id?.toString(),
        program_id: course.program_id?.toString(),
        instructor_id: course.instructor_id?.toString() ?? null
    };

    if (programs !== undefined) {
        serialized.program = programs ? { name: programs.name, slug: programs.slug } : null;
    }

    if (users !== undefined) {
        serialized.instructor_name = users ? `${users.first_name} ${users.last_name}` : null;
    }

    if (_count !== undefined) {
        serialized.unit_count = _count.course_units ?? 0;
    }

    return serialized;
}

// Accepts a cohort record that may include `programs` (`{ select: { name,
// slug } }`), `cohort_courses` / `cohort_members` (arrays, for the admin
// detail view, each with their own nested `courses`/`users`), and/or
// `_count: { select: { cohort_courses, cohort_members } }` for list views.
function serializeCohort(cohort) {
    if (!cohort) return cohort;

    const { programs, cohort_courses, cohort_members, _count, ...rest } = cohort;

    const serialized = {
        ...rest,
        id: cohort.id?.toString(),
        program_id: cohort.program_id?.toString()
    };

    if (programs !== undefined) {
        serialized.program = programs ? { name: programs.name, slug: programs.slug } : null;
    }

    if (cohort_courses !== undefined) {
        serialized.courses = cohort_courses.map(serializeCohortCourse);
    }

    if (cohort_members !== undefined) {
        serialized.members = cohort_members.map(serializeCohortMember);
    }

    if (_count !== undefined) {
        serialized.course_count = _count.cohort_courses ?? 0;
        serialized.member_count = _count.cohort_members ?? 0;
    }

    return serialized;
}

// A cohort_courses join-table row, optionally with its `courses` relation
// (`{ select: { title, slug } }`) expanded.
function serializeCohortCourse(cohortCourse) {
    if (!cohortCourse) return cohortCourse;

    const { courses, ...rest } = cohortCourse;

    const serialized = {
        ...rest,
        id: cohortCourse.id?.toString(),
        cohort_id: cohortCourse.cohort_id?.toString(),
        course_id: cohortCourse.course_id?.toString()
    };

    if (courses !== undefined) {
        serialized.course = courses ? { title: courses.title, slug: courses.slug } : null;
    }

    return serialized;
}

// A cohort_members join-table row, optionally with its `users` relation
// (`{ select: { first_name, last_name, email } }`) expanded.
function serializeCohortMember(cohortMember) {
    if (!cohortMember) return cohortMember;

    const { users, ...rest } = cohortMember;

    const serialized = {
        ...rest,
        id: cohortMember.id?.toString(),
        cohort_id: cohortMember.cohort_id?.toString(),
        user_id: cohortMember.user_id?.toString()
    };

    if (users !== undefined) {
        serialized.user = users
            ? { first_name: users.first_name, last_name: users.last_name, email: users.email }
            : null;
    }

    return serialized;
}

// Accepts an enrollment record that may include `courses` (optionally with
// its own nested `programs`), `cohorts`, and/or `users` relations expanded,
// for the various list/detail views across the admin and self-service
// enrollment endpoints.
function serializeEnrollment(enrollment) {
    if (!enrollment) return enrollment;

    const { courses, cohorts, users, ...rest } = enrollment;

    const serialized = {
        ...rest,
        id: enrollment.id?.toString(),
        user_id: enrollment.user_id?.toString(),
        course_id: enrollment.course_id?.toString(),
        cohort_id: enrollment.cohort_id?.toString() ?? null
    };

    if (courses !== undefined) {
        serialized.course = courses
            ? {
                title: courses.title,
                slug: courses.slug,
                program: courses.programs ? { name: courses.programs.name, slug: courses.programs.slug } : null
            }
            : null;
    }

    if (cohorts !== undefined) {
        serialized.cohort = cohorts ? { name: cohorts.name, code: cohorts.code } : null;
    }

    if (users !== undefined) {
        serialized.user = users
            ? { first_name: users.first_name, last_name: users.last_name, email: users.email }
            : null;
    }

    return serialized;
}

module.exports = {
    serializeUser,
    serializeRole,
    serializeProgram,
    serializeCourse,
    serializeCohort,
    serializeCohortCourse,
    serializeCohortMember,
    serializeEnrollment
};
