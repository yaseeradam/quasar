<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Production Laravel 11 / MySQL 8 Migration for QUASAR (Section 14 Schema + Offline-First Event Ledger).
 * Matches the exact REST contract served locally by apps/sync-server.
 */
return new class extends Migration {
    public function up(): void
    {
        Schema::create('schools', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('name');
            $table->string('school_code', 32)->unique();
            $table->string('address')->nullable();
            $table->string('logo')->nullable();
            $table->string('subscription_status', 32)->default('active');
            $table->timestamps();
        });

        Schema::create('classrooms', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('school_id', 64)->index();
            $table->string('class_name');
            $table->string('academic_session', 32);
            $table->string('term', 32);
            $table->string('focus_lock_world', 64)->nullable();
            $table->boolean('focus_lock_active')->default(false);
            $table->unsignedBigInteger('server_seq')->default(1)->index();
            $table->timestamps();
            $table->foreign('school_id')->references('id')->on('schools')->cascadeOnDelete();
        });

        Schema::create('students', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('school_id', 64)->index();
            $table->string('class_id', 64)->index();
            $table->string('student_number', 64);
            $table->string('display_name');
            $table->string('grade_level', 32);
            $table->string('pin_salt', 128);
            $table->string('pin_hash', 256);
            $table->json('avatar_json');
            $table->unsignedInteger('xp')->default(0);
            $table->unsignedInteger('coins')->default(0);
            $table->decimal('best_wpm', 6, 1)->default(0);
            $table->decimal('avg_accuracy', 5, 1)->default(100);
            $table->unsignedInteger('completed_missions')->default(0);
            $table->json('unlocked_items_json');
            $table->json('unlocked_achievements_json');
            $table->string('selected_vehicle', 32)->default('nova_bolt');
            $table->timestamp('last_activity_at')->nullable();
            $table->unsignedBigInteger('server_seq')->default(1)->index();
            $table->timestamps();
            $table->unique(['school_id', 'student_number']);
            $table->foreign('school_id')->references('id')->on('schools')->cascadeOnDelete();
            $table->foreign('class_id')->references('id')->on('classrooms')->cascadeOnDelete();
        });

        Schema::create('assignments', function (Blueprint $table) {
            $table->string('id', 64)->primary();
            $table->string('school_id', 64)->index();
            $table->string('teacher_id', 64);
            $table->string('class_id', 64)->index();
            $table->string('world_slug', 64)->default('typing_speedway');
            $table->string('game_slug', 64)->default('typing_speedway');
            $table->string('title');
            $table->text('instructions');
            $table->string('mode', 32);
            $table->string('difficulty', 32);
            $table->unsignedSmallInteger('target_wpm')->default(25);
            $table->unsignedSmallInteger('target_accuracy')->default(92);
            $table->boolean('forgiving_punctuation')->default(false);
            $table->date('deadline');
            $table->unsignedInteger('xp_reward')->default(100);
            $table->unsignedInteger('coin_reward')->default(50);
            $table->string('status', 16)->default('active');
            $table->unsignedBigInteger('server_seq')->default(1)->index();
            $table->timestamps();
        });

        Schema::create('telemetry_events', function (Blueprint $table) {
            $table->bigIncrements('server_seq');
            $table->string('event_id', 64)->unique(); // Strict idempotency deduplication key
            $table->string('school_id', 64)->index();
            $table->string('device_id', 64)->index();
            $table->unsignedBigInteger('device_seq');
            $table->string('student_id', 64)->index();
            $table->string('class_id', 64)->index();
            $table->string('event_type', 64);
            $table->json('payload_json');
            $table->timestamp('client_wall_time_utc')->nullable();
            $table->timestamp('received_at_utc');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('telemetry_events');
        Schema::dropIfExists('assignments');
        Schema::dropIfExists('students');
        Schema::dropIfExists('classrooms');
        Schema::dropIfExists('schools');
    }
};
