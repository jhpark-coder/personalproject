-- FitMate initial relational schema (MySQL 8.0)

CREATE TABLE IF NOT EXISTS users (
    id BIGINT NOT NULL AUTO_INCREMENT,
    email VARCHAR(255) NOT NULL,
    password VARCHAR(255),
    nickname VARCHAR(255),
    name VARCHAR(255) NOT NULL,
    birth_date VARCHAR(255),
    gender VARCHAR(255),
    phone_number VARCHAR(255),
    email_verified BIT(1) NOT NULL DEFAULT b'0',
    oauth_provider VARCHAR(255),
    oauth_id VARCHAR(255),
    profile_image VARCHAR(255),
    google_oauth_id VARCHAR(255),
    google_email VARCHAR(255),
    google_name VARCHAR(255),
    google_picture VARCHAR(255),
    goal VARCHAR(255),
    height VARCHAR(255),
    weight VARCHAR(255),
    age VARCHAR(255),
    experience VARCHAR(255),
    role VARCHAR(255) DEFAULT 'ROLE_USER',
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT UK_USERS_EMAIL UNIQUE (email),
    CONSTRAINT UK_USERS_OAUTH_PROVIDER_ID UNIQUE (oauth_provider, oauth_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS body_records (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    measure_date DATE NOT NULL,
    weight DOUBLE,
    body_fat_percentage DOUBLE,
    muscle_mass DOUBLE,
    notes VARCHAR(255),
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_body_records_user_date (user_id, measure_date),
    CONSTRAINT fk_body_records_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS workout_records (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    workout_date DATE NOT NULL,
    workout_type VARCHAR(255) NOT NULL,
    duration INT,
    calories INT,
    intensity INT,
    difficulty VARCHAR(255) NOT NULL,
    sets INT,
    reps INT,
    weight DOUBLE,
    notes VARCHAR(255),
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_workout_records_user_date (user_id, workout_date),
    CONSTRAINT fk_workout_records_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exercise (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(255),
    korean_name VARCHAR(255),
    description VARCHAR(2000),
    category VARCHAR(255),
    muscle_group VARCHAR(255),
    mets DOUBLE,
    intensity VARCHAR(255),
    PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exercise_equipment (
    exercise_id BIGINT NOT NULL,
    equipment VARCHAR(255),
    INDEX idx_exercise_equipment_exercise_id (exercise_id),
    CONSTRAINT fk_exercise_equipment_exercise FOREIGN KEY (exercise_id) REFERENCES exercise (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exercise_muscles (
    exercise_id BIGINT NOT NULL,
    muscle VARCHAR(255),
    INDEX idx_exercise_muscles_exercise_id (exercise_id),
    CONSTRAINT fk_exercise_muscles_exercise FOREIGN KEY (exercise_id) REFERENCES exercise (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exercise_muscles_secondary (
    exercise_id BIGINT NOT NULL,
    muscle_secondary VARCHAR(255),
    INDEX idx_exercise_muscles_secondary_exercise_id (exercise_id),
    CONSTRAINT fk_exercise_muscles_secondary_exercise FOREIGN KEY (exercise_id) REFERENCES exercise (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS exercise_instructions (
    id BIGINT NOT NULL AUTO_INCREMENT,
    exercise_id VARCHAR(64) NOT NULL,
    name_ko VARCHAR(255),
    instructions_ko_json TEXT,
    updated_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT idx_exercise_instructions_exercise_id UNIQUE (exercise_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS food_items (
    id BIGINT NOT NULL AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL,
    serving_size_gram DOUBLE NOT NULL,
    calories INT NOT NULL,
    protein DOUBLE NOT NULL,
    carbs DOUBLE NOT NULL,
    fat DOUBLE NOT NULL,
    category VARCHAR(40),
    source VARCHAR(40),
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    INDEX idx_food_items_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS diet_entries (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    food_item_id BIGINT,
    food_name VARCHAR(120) NOT NULL,
    meal_type VARCHAR(20) NOT NULL,
    eaten_at DATETIME(6) NOT NULL,
    serving_multiplier DOUBLE NOT NULL,
    serving_grams DOUBLE,
    calories INT NOT NULL,
    protein DOUBLE NOT NULL,
    carbs DOUBLE NOT NULL,
    fat DOUBLE NOT NULL,
    memo VARCHAR(500),
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6),
    PRIMARY KEY (id),
    INDEX idx_diet_entries_user_eaten_at (user_id, eaten_at),
    CONSTRAINT fk_diet_entries_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_diet_entries_food_item FOREIGN KEY (food_item_id) REFERENCES food_items (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS diet_goals (
    id BIGINT NOT NULL AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    daily_calories INT NOT NULL,
    protein DOUBLE NOT NULL,
    carbs DOUBLE NOT NULL,
    fat DOUBLE NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT UK_DIET_GOALS_USER UNIQUE (user_id),
    CONSTRAINT fk_diet_goals_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
