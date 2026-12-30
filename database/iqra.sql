CREATE TABLE IF NOT EXISTS users (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, email VARCHAR(254) UNIQUE,
 password VARCHAR(255), google_id VARCHAR(128) UNIQUE,
 revision INT DEFAULT 0, snapshot MEDIUMTEXT, backup MEDIUMTEXT,
 role ENUM('learner','teacher','admin','general') NOT NULL DEFAULT 'learner', full_name VARCHAR(100)
);
CREATE TABLE IF NOT EXISTS surahs (
 id SMALLINT PRIMARY KEY, arabic_name VARCHAR(100) NOT NULL, name VARCHAR(100) NOT NULL,
 english_name VARCHAR(160) NOT NULL, revelation VARCHAR(20) NOT NULL,
 ayah_count SMALLINT NOT NULL, practice_level VARCHAR(24)
);
CREATE TABLE IF NOT EXISTS ayahs (
 surah_id SMALLINT NOT NULL, ayah_no SMALLINT NOT NULL,
 arabic_text TEXT NOT NULL, translation_ms TEXT NOT NULL, translation_en TEXT NOT NULL,
 PRIMARY KEY(surah_id,ayah_no), FOREIGN KEY(surah_id) REFERENCES surahs(id)
);
CREATE TABLE IF NOT EXISTS makhraj (
 id TINYINT PRIMARY KEY, name VARCHAR(60), area VARCHAR(100), guidance TEXT
);
CREATE TABLE IF NOT EXISTS hijaiyah_letters (
 id TINYINT PRIMARY KEY, glyph VARCHAR(8) NOT NULL UNIQUE, name VARCHAR(40), guidance TEXT
);
CREATE TABLE IF NOT EXISTS letter_makhraj (
 letter_id TINYINT, makhraj_id TINYINT, PRIMARY KEY(letter_id,makhraj_id),
 FOREIGN KEY(letter_id) REFERENCES hijaiyah_letters(id), FOREIGN KEY(makhraj_id) REFERENCES makhraj(id)
);
CREATE TABLE IF NOT EXISTS harakat (
 id TINYINT PRIMARY KEY, name VARCHAR(40), symbol VARCHAR(8)
);
CREATE TABLE IF NOT EXISTS flashcards (
 id SMALLINT PRIMARY KEY, surah_id SMALLINT NOT NULL, ayah_no SMALLINT NOT NULL,
 word_count SMALLINT NOT NULL, UNIQUE(surah_id,ayah_no),
 FOREIGN KEY(surah_id,ayah_no) REFERENCES ayahs(surah_id,ayah_no)
);
CREATE TABLE IF NOT EXISTS quizzes (
 quiz_date DATE PRIMARY KEY, question_count TINYINT NOT NULL DEFAULT 5
);
CREATE TABLE IF NOT EXISTS questions (
 quiz_date DATE, position_no TINYINT, flashcard_id SMALLINT NOT NULL,
 question_type VARCHAR(40) NOT NULL, missing_word_no SMALLINT,
 PRIMARY KEY(quiz_date,position_no), UNIQUE(quiz_date,flashcard_id),
 FOREIGN KEY(quiz_date) REFERENCES quizzes(quiz_date), FOREIGN KEY(flashcard_id) REFERENCES flashcards(id)
);
CREATE TABLE IF NOT EXISTS user_settings (
 user_id BIGINT PRIMARY KEY, display_name VARCHAR(255), theme VARCHAR(32),
 reciter VARCHAR(120), translation VARCHAR(8), daily_target INT, goal_focus INT,
 sounds_enabled BOOLEAN, last_surah SMALLINT, full_surah BOOLEAN, landscape INT,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(last_surah) REFERENCES surahs(id)
);
CREATE TABLE IF NOT EXISTS bookmarks (
 user_id BIGINT, surah_id SMALLINT, ayah_no SMALLINT, PRIMARY KEY(user_id,surah_id,ayah_no),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(surah_id,ayah_no) REFERENCES ayahs(surah_id,ayah_no)
);
CREATE TABLE IF NOT EXISTS learning_progress (
 user_id BIGINT, lesson_key VARCHAR(40), module VARCHAR(30) NOT NULL,
 letter_id TINYINT, harakat_id TINYINT, makhraj_id TINYINT, surah_id SMALLINT,
 stars TINYINT, completed_on DATE, PRIMARY KEY(user_id,lesson_key),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(letter_id) REFERENCES hijaiyah_letters(id), FOREIGN KEY(harakat_id) REFERENCES harakat(id),
 FOREIGN KEY(makhraj_id) REFERENCES makhraj(id), FOREIGN KEY(surah_id) REFERENCES surahs(id)
);
CREATE TABLE IF NOT EXISTS daily_streaks (
 user_id BIGINT, activity_date DATE, consecutive_days INT, xp INT, reading_target INT,
 PRIMARY KEY(user_id,activity_date), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS daily_activity (
 user_id BIGINT, activity_date DATE, activity VARCHAR(20), surah_id SMALLINT, ayah_no SMALLINT,
 PRIMARY KEY(user_id,activity_date,activity,surah_id,ayah_no),
 FOREIGN KEY(user_id,activity_date) REFERENCES daily_streaks(user_id,activity_date) ON DELETE CASCADE,
 FOREIGN KEY(surah_id,ayah_no) REFERENCES ayahs(surah_id,ayah_no)
);
CREATE TABLE IF NOT EXISTS hafazan_progress (
 user_id BIGINT, surah_id SMALLINT, ayah_no SMALLINT, memorized BOOLEAN NOT NULL,
 PRIMARY KEY(user_id,surah_id,ayah_no), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(surah_id,ayah_no) REFERENCES ayahs(surah_id,ayah_no)
);
CREATE TABLE IF NOT EXISTS murajaah (
 user_id BIGINT, surah_id SMALLINT, ayah_no SMALLINT, review_step TINYINT, next_review DATE,
 PRIMARY KEY(user_id,surah_id,ayah_no), INDEX(user_id,next_review),
 FOREIGN KEY(user_id,surah_id,ayah_no) REFERENCES hafazan_progress(user_id,surah_id,ayah_no) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS recitation_results (
 user_id BIGINT, attempt_no INT, attempted_on DATE, mode VARCHAR(24), test_type VARCHAR(24),
 surah_id SMALLINT NOT NULL, ayah_no SMALLINT, word_score TINYINT UNSIGNED, sequence_score TINYINT UNSIGNED,
 PRIMARY KEY(user_id,attempt_no), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(surah_id) REFERENCES surahs(id), FOREIGN KEY(surah_id,ayah_no) REFERENCES ayahs(surah_id,ayah_no)
);
CREATE TABLE IF NOT EXISTS recitation_errors (
 user_id BIGINT, attempt_no INT, word_position INT, error_type VARCHAR(20), expected_word VARCHAR(255),
 PRIMARY KEY(user_id,attempt_no,word_position),
 FOREIGN KEY(user_id,attempt_no) REFERENCES recitation_results(user_id,attempt_no) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS pronunciation_results (
 user_id BIGINT, attempt_no INT, attempted_on DATE, letter_id TINYINT NOT NULL,
 assessment ENUM('match','review','uncertain','unavailable') NOT NULL,
 PRIMARY KEY(user_id,attempt_no), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(letter_id) REFERENCES hijaiyah_letters(id)
);
CREATE TABLE IF NOT EXISTS quiz_results (
 user_id BIGINT, quiz_date DATE, position_no TINYINT, correct BOOLEAN NOT NULL,
 PRIMARY KEY(user_id,quiz_date,position_no), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(quiz_date,position_no) REFERENCES questions(quiz_date,position_no)
);
CREATE TABLE IF NOT EXISTS flashcard_progress (
 user_id BIGINT, studied_on DATE, flashcard_id SMALLINT, deck VARCHAR(12), remembered BOOLEAN NOT NULL,
 PRIMARY KEY(user_id,studied_on,flashcard_id,deck), FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
 FOREIGN KEY(flashcard_id) REFERENCES flashcards(id)
);
CREATE TABLE IF NOT EXISTS teacher_applications (
 user_id BIGINT PRIMARY KEY, full_name VARCHAR(100) NOT NULL, institution VARCHAR(150) NOT NULL, note VARCHAR(500),
 status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending', applied_at DATETIME NOT NULL, decided_at DATETIME,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS classes (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, teacher_id BIGINT NOT NULL, code CHAR(8) NOT NULL UNIQUE,
 title VARCHAR(100) NOT NULL, archived BOOLEAN NOT NULL DEFAULT FALSE, created_at DATETIME NOT NULL,
 FOREIGN KEY(teacher_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS class_members (
 class_id BIGINT, user_id BIGINT, display_name VARCHAR(100) NOT NULL, consented_at DATETIME NOT NULL,
 PRIMARY KEY(class_id,user_id), FOREIGN KEY(class_id) REFERENCES classes(id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS assignments (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, class_id BIGINT NOT NULL, surah_id SMALLINT, ayah_no SMALLINT, letter_id TINYINT,
 instructions VARCHAR(2000), due_on DATE, created_at DATETIME NOT NULL,
 title VARCHAR(150), link VARCHAR(500), file CHAR(40), file_name VARCHAR(150), must_do BOOLEAN NOT NULL DEFAULT TRUE,
 FOREIGN KEY(class_id) REFERENCES classes(id) ON DELETE CASCADE, FOREIGN KEY(surah_id) REFERENCES surahs(id),
 FOREIGN KEY(surah_id,ayah_no) REFERENCES ayahs(surah_id,ayah_no), FOREIGN KEY(letter_id) REFERENCES hijaiyah_letters(id)
);
CREATE TABLE IF NOT EXISTS submissions (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, assignment_id BIGINT NOT NULL, user_id BIGINT NOT NULL,
 recording CHAR(40), submitted_at DATETIME NOT NULL, verdict ENUM('correct','improve'), comment VARCHAR(1000), reviewed_at DATETIME,
 file CHAR(40), file_name VARCHAR(150),
 INDEX(recording), FOREIGN KEY(assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS feedback (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, class_id BIGINT NOT NULL, user_id BIGINT NOT NULL,
 body VARCHAR(1000) NOT NULL, created_at DATETIME NOT NULL,
 FOREIGN KEY(class_id,user_id) REFERENCES class_members(class_id,user_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS admin_log (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, actor_id BIGINT, target_id BIGINT NOT NULL, action VARCHAR(160) NOT NULL, created_at DATETIME NOT NULL,
 FOREIGN KEY(actor_id) REFERENCES users(id) ON DELETE SET NULL, FOREIGN KEY(target_id) REFERENCES users(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS notifications (
 id BIGINT PRIMARY KEY AUTO_INCREMENT, user_id BIGINT NOT NULL, kind VARCHAR(20) NOT NULL, subject VARCHAR(220) NOT NULL DEFAULT '',
 link VARCHAR(100), created_at DATETIME NOT NULL, read_at DATETIME, INDEX(user_id,created_at),
 FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
