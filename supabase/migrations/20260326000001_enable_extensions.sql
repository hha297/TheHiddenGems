-- Enable required PostgreSQL extensions for The Hidden Gems.
-- PostGIS powers geographic queries; citext helps with case-insensitive usernames.

create extension if not exists "pgcrypto";
create extension if not exists "citext";
create extension if not exists "postgis";

comment on extension postgis is 'Geographic objects and spatial indexes for place discovery';
