// The guard is shared by every Nexus service; Account modules keep importing it from here.
export { RateLimit, RateLimitGuard, type RateLimitRule } from '@nexus/service-kit';
