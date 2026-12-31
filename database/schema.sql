-- LifeLink MySQL schema. Equivalent to Flask init-db.
CREATE DATABASE IF NOT EXISTS lifelink CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE lifelink;
CREATE TABLE IF NOT EXISTS users (
	id INTEGER NOT NULL AUTO_INCREMENT,
	name VARCHAR(100) NOT NULL,
	email VARCHAR(190) NOT NULL,
	password_hash VARCHAR(255) NOT NULL,
	`role` VARCHAR(16) NOT NULL,
	verified BOOL NOT NULL,
	phone VARCHAR(30) NOT NULL,
	district VARCHAR(40) NOT NULL,
	blood_group VARCHAR(3) NOT NULL,
	available BOOL NOT NULL,
	screening_ready BOOL NOT NULL,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (email)
) ENGINE=InnoDB;
CREATE INDEX ix_users_role ON users (`role`);
CREATE TABLE IF NOT EXISTS blood_requests (
	id INTEGER NOT NULL AUTO_INCREMENT,
	requester_id INTEGER NOT NULL,
	hospital VARCHAR(140) NOT NULL,
	district VARCHAR(40) NOT NULL,
	blood_group VARCHAR(3) NOT NULL,
	units INTEGER NOT NULL,
	urgency VARCHAR(16) NOT NULL,
	notes VARCHAR(500) NOT NULL,
	status VARCHAR(16) NOT NULL,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(requester_id) REFERENCES users (id)
) ENGINE=InnoDB;
CREATE INDEX ix_blood_requests_requester_id ON blood_requests (requester_id);
CREATE INDEX ix_blood_requests_status ON blood_requests (status);
CREATE TABLE IF NOT EXISTS notifications (
	id INTEGER NOT NULL AUTO_INCREMENT,
	user_id INTEGER NOT NULL,
	message VARCHAR(300) NOT NULL,
	`read` BOOL NOT NULL,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(user_id) REFERENCES users (id)
) ENGINE=InnoDB;
CREATE INDEX ix_notifications_user_id ON notifications (user_id);
CREATE TABLE IF NOT EXISTS invitations (
	id INTEGER NOT NULL AUTO_INCREMENT,
	request_id INTEGER NOT NULL,
	donor_id INTEGER NOT NULL,
	sender_id INTEGER NOT NULL,
	status VARCHAR(16) NOT NULL,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (id),
	CONSTRAINT uq_request_donor UNIQUE (request_id, donor_id),
	FOREIGN KEY(request_id) REFERENCES blood_requests (id),
	FOREIGN KEY(donor_id) REFERENCES users (id),
	FOREIGN KEY(sender_id) REFERENCES users (id)
) ENGINE=InnoDB;
CREATE INDEX ix_invitations_donor_id ON invitations (donor_id);
CREATE TABLE IF NOT EXISTS donations (
	id INTEGER NOT NULL AUTO_INCREMENT,
	invitation_id INTEGER NOT NULL,
	recorded_by INTEGER NOT NULL,
	donation_date DATE NOT NULL,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (invitation_id),
	FOREIGN KEY(invitation_id) REFERENCES invitations (id),
	FOREIGN KEY(recorded_by) REFERENCES users (id)
) ENGINE=InnoDB;
