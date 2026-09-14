require("dotenv").config();
const bcrypt = require("bcryptjs");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const ROLE_NAMES = ["SUPER_ADMIN", "ADMIN", "INSTRUCTOR", "PARTICIPANT"];

const SEED_USERS = [
    {
        role: "SUPER_ADMIN",
        first_name: "Admin",
        last_name: "User",
        email: "admin@educore.test",
        password: "Admin@12345",
    },
    {
        role: "INSTRUCTOR",
        first_name: "Ines",
        last_name: "Teach",
        email: "instructor@educore.test",
        password: "Instructor@12345",
    },
    {
        role: "PARTICIPANT",
        first_name: "Test",
        last_name: "Learner",
        email: "learner@educore.test",
        password: "Learner@12345",
    },
];

async function main() {
    for (const name of ROLE_NAMES) {
        await prisma.roles.upsert({ where: { name }, update: {}, create: { name } });
    }

    const users = {};
    for (const u of SEED_USERS) {
        const role = await prisma.roles.findUnique({ where: { name: u.role } });
        const password_hash = await bcrypt.hash(u.password, 12);

        const user = await prisma.users.upsert({
            where: { email: u.email },
            update: {},
            create: {
                role_id: role.id,
                first_name: u.first_name,
                last_name: u.last_name,
                email: u.email,
                password_hash,
                status: "active",
            },
        });
        users[u.role] = user;

        console.log(`${u.role} -> ${u.email} / ${u.password}`);
    }

    const program = await prisma.programs.upsert({
        where: { slug: "web-development" },
        update: {},
        create: {
            name: "Web Development",
            slug: "web-development",
            description: "Go from fundamentals to full-stack apps with hands-on projects.",
            status: "published",
            created_by: users.SUPER_ADMIN.id,
        },
    });

    const course = await prisma.courses.upsert({
        where: { slug: "intro-to-react" },
        update: {},
        create: {
            program_id: program.id,
            instructor_id: users.INSTRUCTOR.id,
            title: "Intro to React",
            slug: "intro-to-react",
            description: "Build interactive interfaces with components, state, and hooks.",
            status: "published",
            estimated_hours: 12,
        },
    });

    await prisma.courses.upsert({
        where: { slug: "advanced-css" },
        update: {},
        create: {
            program_id: program.id,
            instructor_id: users.INSTRUCTOR.id,
            title: "Advanced CSS",
            slug: "advanced-css",
            description: "Layouts, animations, and responsive design patterns that hold up.",
            status: "draft",
            estimated_hours: 8,
        },
    });

    const cohort = await prisma.cohorts.upsert({
        where: { code: "WEBDEV-2026-A" },
        update: {},
        create: {
            program_id: program.id,
            name: "Web Development — Cohort A",
            code: "WEBDEV-2026-A",
            status: "active",
        },
    });

    await prisma.cohort_courses.upsert({
        where: { cohort_id_course_id: { cohort_id: cohort.id, course_id: course.id } },
        update: {},
        create: { cohort_id: cohort.id, course_id: course.id, status: "active" },
    });

    await prisma.enrollments.upsert({
        where: { user_id_course_id: { user_id: users.PARTICIPANT.id, course_id: course.id } },
        update: {},
        create: {
            user_id: users.PARTICIPANT.id,
            course_id: course.id,
            cohort_id: cohort.id,
            status: "active",
        },
    });

    console.log("Seeded program, 2 courses, 1 cohort, 1 enrollment.");
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
