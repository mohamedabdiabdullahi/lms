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

// A course_units record, optionally with its `topics` relation (array,
// each already carrying its own nested content) expanded.
function serializeUnit(unit) {
    if (!unit) return unit;

    const { topics, courses, ...rest } = unit;

    const serialized = {
        ...rest,
        id: unit.id?.toString(),
        course_id: unit.course_id?.toString()
    };

    if (topics !== undefined) {
        serialized.topics = topics.map(serializeTopic);
    }

    return serialized;
}

// A topics record. `learning_contents` and `assignments` are the nested
// authoring/learning children; `topic_progress` (an array, filtered to the
// current caller's own row by the query) becomes a single `my_progress`
// object for the learner-facing tree.
function serializeTopic(topic) {
    if (!topic) return topic;

    const { learning_contents, assignments, quizzes, topic_progress, course_units, ...rest } = topic;

    const serialized = {
        ...rest,
        id: topic.id?.toString(),
        unit_id: topic.unit_id?.toString()
    };

    if (learning_contents !== undefined) {
        serialized.contents = learning_contents.map(serializeContent);
    }

    if (assignments !== undefined) {
        serialized.assignments = assignments.map(serializeAssignment);
    }

    if (quizzes !== undefined) {
        serialized.quizzes = quizzes.map(serializeQuiz);
    }

    if (topic_progress !== undefined) {
        serialized.my_progress = topic_progress[0] ? serializeProgress(topic_progress[0]) : null;
    }

    return serialized;
}

function serializeContent(content) {
    if (!content) return content;

    return {
        ...content,
        id: content.id?.toString(),
        topic_id: content.topic_id?.toString()
    };
}

// `model_answer` is stripped whenever `forLearner` is true — students should
// never receive the instructor's answer key alongside the assignment.
function serializeAssignment(assignment, { forLearner = false } = {}) {
    if (!assignment) return assignment;

    const { assignment_submissions, model_answer, ...rest } = assignment;

    const serialized = {
        ...rest,
        id: assignment.id?.toString(),
        topic_id: assignment.topic_id?.toString()
    };

    if (!forLearner) {
        serialized.model_answer = model_answer ?? null;
    }

    if (assignment_submissions !== undefined) {
        serialized.my_submission = assignment_submissions[0] ? serializeSubmission(assignment_submissions[0]) : null;
    }

    return serialized;
}

// An assignment_submissions record, optionally with the submitting `users`
// relation expanded for an instructor's grading queue.
function serializeSubmission(submission) {
    if (!submission) return submission;

    const {
        users_assignment_submissions_user_idTousers: user,
        users_assignment_submissions_reviewed_byTousers: reviewer,
        ...rest
    } = submission;

    const serialized = {
        ...rest,
        id: submission.id?.toString(),
        assignment_id: submission.assignment_id?.toString(),
        user_id: submission.user_id?.toString(),
        reviewed_by: submission.reviewed_by?.toString() ?? null
    };

    if (user !== undefined) {
        serialized.user = user ? { first_name: user.first_name, last_name: user.last_name, email: user.email } : null;
    }

    if (reviewer !== undefined) {
        serialized.reviewer = reviewer ? { first_name: reviewer.first_name, last_name: reviewer.last_name } : null;
    }

    return serialized;
}

function serializeProgress(progress) {
    if (!progress) return progress;

    return {
        ...progress,
        id: progress.id?.toString(),
        user_id: progress.user_id?.toString(),
        topic_id: progress.topic_id?.toString()
    };
}

// A quiz_options record. `stripAnswer` hides `is_correct` — used when
// building the learner-facing quiz (never reveal the key before grading).
function serializeOption(option, { stripAnswer = false } = {}) {
    if (!option) return option;

    const serialized = {
        ...option,
        id: option.id?.toString(),
        question_id: option.question_id?.toString()
    };

    if (stripAnswer) delete serialized.is_correct;

    return serialized;
}

// A quiz_questions record, optionally with its `quiz_options` expanded.
function serializeQuestion(question, { stripAnswer = false } = {}) {
    if (!question) return question;

    const { quiz_options, quiz_answers, ...rest } = question;

    const serialized = {
        ...rest,
        id: question.id?.toString(),
        quiz_id: question.quiz_id?.toString()
    };

    if (quiz_options !== undefined) {
        serialized.options = quiz_options.map((o) => serializeOption(o, { stripAnswer }));
    }

    return serialized;
}

// A quizzes record. `quiz_questions` are the nested authoring/learning
// children; `quiz_attempts` (filtered to the current caller by the query)
// becomes `my_attempts` — the learner's own attempt history for this quiz.
function serializeQuiz(quiz, { stripAnswers = false } = {}) {
    if (!quiz) return quiz;

    const { quiz_questions, quiz_attempts, topics, ...rest } = quiz;

    const serialized = {
        ...rest,
        id: quiz.id?.toString(),
        topic_id: quiz.topic_id?.toString()
    };

    if (quiz_questions !== undefined) {
        serialized.questions = quiz_questions.map((q) => serializeQuestion(q, { stripAnswer: stripAnswers }));
    }

    if (quiz_attempts !== undefined) {
        serialized.my_attempts = quiz_attempts.map(serializeAttempt);
    }

    return serialized;
}

// A quiz_attempts record, optionally with its `quiz_answers` expanded
// (each answer already carries whether it was correct — safe to show back
// to the student who made it, since the attempt is already graded).
function serializeAttempt(attempt) {
    if (!attempt) return attempt;

    const { quiz_answers, ...rest } = attempt;

    const serialized = {
        ...rest,
        id: attempt.id?.toString(),
        quiz_id: attempt.quiz_id?.toString(),
        user_id: attempt.user_id?.toString()
    };

    if (quiz_answers !== undefined) {
        serialized.answers = quiz_answers.map((a) => ({
            ...a,
            id: a.id?.toString(),
            attempt_id: a.attempt_id?.toString(),
            question_id: a.question_id?.toString(),
            selected_option_id: a.selected_option_id?.toString() ?? null
        }));
    }

    return serialized;
}

// A participant_graduation record.
function serializeGraduation(record) {
    if (!record) return record;

    return {
        ...record,
        id: record.id?.toString(),
        user_id: record.user_id?.toString(),
        program_id: record.program_id?.toString(),
        cohort_id: record.cohort_id?.toString() ?? null,
        approved_by: record.approved_by?.toString() ?? null
    };
}

// A certificates record, optionally with its `programs` and/or `users`
// relations expanded.
function serializeCertificate(certificate) {
    if (!certificate) return certificate;

    const { programs, users, ...rest } = certificate;

    const serialized = {
        ...rest,
        id: certificate.id?.toString(),
        user_id: certificate.user_id?.toString(),
        program_id: certificate.program_id?.toString()
    };

    if (programs !== undefined) {
        serialized.program = programs ? { name: programs.name, slug: programs.slug } : null;
    }

    if (users !== undefined) {
        serialized.user = users ? { first_name: users.first_name, last_name: users.last_name, email: users.email } : null;
    }

    return serialized;
}

// An announcements record, optionally with its `users` (creator) relation
// expanded.
function serializeAnnouncement(announcement) {
    if (!announcement) return announcement;

    const { users, ...rest } = announcement;

    const serialized = {
        ...rest,
        id: announcement.id?.toString(),
        target_id: announcement.target_id?.toString() ?? null,
        created_by: announcement.created_by?.toString() ?? null
    };

    if (users !== undefined) {
        serialized.created_by_name = users ? `${users.first_name} ${users.last_name}` : null;
    }

    return serialized;
}

module.exports = {
    serializeUser,
    serializeRole,
    serializeProgram,
    serializeCourse,
    serializeCohort,
    serializeAnnouncement,
    serializeCohortCourse,
    serializeCohortMember,
    serializeEnrollment,
    serializeUnit,
    serializeTopic,
    serializeContent,
    serializeAssignment,
    serializeSubmission,
    serializeProgress,
    serializeOption,
    serializeQuestion,
    serializeQuiz,
    serializeGraduation,
    serializeCertificate,
    serializeAttempt
};
