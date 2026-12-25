-- Read-only examples. Select iqra_daily in HeidiSQL, then run one query at a time.
SELECT id, name, arabic_name, practice_level, ayah_count FROM surahs WHERE practice_level IS NOT NULL ORDER BY id;

SELECT s.name, a.ayah_no, a.arabic_text, a.translation_ms, a.translation_en
FROM ayahs a JOIN surahs s ON s.id=a.surah_id
WHERE s.id=1 ORDER BY a.ayah_no;

-- The five questions and matching flashcards for each day
SELECT q.quiz_date, q.position_no, q.question_type, f.id AS card, s.name, f.ayah_no,
       a.arabic_text, a.translation_ms
FROM questions q JOIN flashcards f ON f.id=q.flashcard_id
JOIN surahs s ON s.id=f.surah_id
JOIN ayahs a ON a.surah_id=f.surah_id AND a.ayah_no=f.ayah_no
ORDER BY q.quiz_date DESC, q.position_no;

-- Signed-in accounts, without password hashes or encrypted save data
SELECT u.id, u.revision, p.display_name, p.translation, p.daily_target
FROM users u LEFT JOIN user_settings p ON p.user_id=u.id;

SELECT p.user_id, p.module, h.glyph, h.name, v.name AS vowel, m.name AS articulation,
       p.completed_on, p.surah_id, p.stars
FROM learning_progress p
LEFT JOIN hijaiyah_letters h ON h.id=p.letter_id
LEFT JOIN harakat v ON v.id=p.harakat_id
LEFT JOIN makhraj m ON m.id=p.makhraj_id
ORDER BY p.user_id, p.completed_on DESC;

SELECT h.user_id, s.name, h.ayah_no, h.memorized, m.next_review
FROM hafazan_progress h JOIN surahs s ON s.id=h.surah_id
LEFT JOIN murajaah m USING (user_id,surah_id,ayah_no)
ORDER BY m.next_review;

SELECT r.user_id, r.attempt_no, r.attempted_on, s.name, r.ayah_no,
       r.word_score, r.sequence_score, e.word_position, e.error_type, e.expected_word
FROM recitation_results r JOIN surahs s ON s.id=r.surah_id
LEFT JOIN recitation_errors e ON e.user_id=r.user_id AND e.attempt_no=r.attempt_no
ORDER BY r.user_id, r.attempt_no DESC, e.word_position;

SELECT r.user_id, r.quiz_date, COUNT(*) AS answered, SUM(r.correct) AS correct
FROM quiz_results r GROUP BY r.user_id, r.quiz_date ORDER BY r.quiz_date DESC;

SELECT f.user_id, f.studied_on, f.deck, s.name, c.ayah_no, f.remembered
FROM flashcard_progress f JOIN flashcards c ON c.id=f.flashcard_id
JOIN surahs s ON s.id=c.surah_id ORDER BY f.studied_on DESC;

SELECT user_id, activity_date, consecutive_days, xp, reading_target
FROM daily_streaks ORDER BY activity_date DESC;
