package com.yourname.villagerrelations.profession;

import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.data.RelationshipComponent;
import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.entity.ai.brain.task.MultiTickTask;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.text.Text;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;

import java.util.*;

/**
 * Officiant AI brain & 100-tick CeremonyTask (Specification Sec. 4.4 & Sec. 10.2).
 */
public class OfficiantBrain {
    public record QueuedCeremony(UUID partnerA, UUID partnerB, BlockPos altarPos,
                                 int ringStandingBonus, UUID initiatorPlayerUuid) {}

    private static final Queue<QueuedCeremony> CEREMONY_QUEUE = new ArrayDeque<>();
    public static final int CEREMONY_DURATION_TICKS = 100;
    public static final int GUEST_SEATING_CAPACITY = 12;

    public static void queueCeremony(UUID a, UUID b, BlockPos altarPos, int ringBonus, UUID playerUuid) {
        CEREMONY_QUEUE.add(new QueuedCeremony(a, b, altarPos, ringBonus, playerUuid));
    }

    public static boolean hasQueuedCeremony() {
        return !CEREMONY_QUEUE.isEmpty();
    }

    public static class CeremonyTask extends MultiTickTask<VillagerEntity> {
        private QueuedCeremony active;
        private int timer = 0;

        public CeremonyTask() {
            super(Map.of(), CEREMONY_DURATION_TICKS + 40);
        }

        @Override
        protected boolean shouldRun(ServerWorld world, VillagerEntity officiant) {
            if (!OfficiantProfession.isOfficiant(officiant) || CEREMONY_QUEUE.isEmpty()) {
                return false;
            }
            QueuedCeremony peek = CEREMONY_QUEUE.peek();
            if (peek == null) return false;
            var a = world.getEntity(peek.partnerA());
            var b = world.getEntity(peek.partnerB());
            if (!(a instanceof VillagerEntity va) || !(b instanceof VillagerEntity vb)) {
                CEREMONY_QUEUE.poll();
                return false;
            }
            return va.squaredDistanceTo(peek.altarPos().toCenterPos()) <= 36.0
                    && vb.squaredDistanceTo(peek.altarPos().toCenterPos()) <= 36.0;
        }

        @Override
        protected void run(ServerWorld world, VillagerEntity officiant, long time) {
            this.active = CEREMONY_QUEUE.poll();
            this.timer = 0;
            if (active == null) return;

            if (world.getEntity(active.partnerA()) instanceof VillagerEntity va
                    && world.getEntity(active.partnerB()) instanceof VillagerEntity vb) {
                va.getDataTracker().set(RelationshipComponent.CEREMONY_POSE, true);
                vb.getDataTracker().set(RelationshipComponent.CEREMONY_POSE, true);
                inviteGuests(world, active.altarPos(), va.getUuid(), vb.getUuid());
            }
        }

        @Override
        protected void keepRunning(ServerWorld world, VillagerEntity officiant, long time) {
            if (active == null) return;
            timer++;

            if (timer >= CEREMONY_DURATION_TICKS) {
                if (world.getEntity(active.partnerA()) instanceof VillagerEntity va
                        && world.getEntity(active.partnerB()) instanceof VillagerEntity vb) {
                    long worldDay = world.getTimeOfDay() / 24000L;
                    ServerPlayerEntity initiator = active.initiatorPlayerUuid() != null
                            ? world.getServer().getPlayerManager().getPlayer(active.initiatorPlayerUuid())
                            : null;
                    RelationshipComponent.marry(va, vb, worldDay, active.ringStandingBonus(), initiator);

                    // Totem-style particle burst & bell chime (Sec. 4.3)
                    world.spawnParticles(ParticleTypes.TOTEM_OF_UNDYING,
                            active.altarPos().getX() + 0.5,
                            active.altarPos().getY() + 1.5,
                            active.altarPos().getZ() + 0.5,
                            45, 0.8, 0.8, 0.8, 0.25);
                    world.playSound(null, active.altarPos(), MRRegistries.WEDDING_BELL_CHIME,
                            SoundCategory.NEUTRAL, 1.0f, 1.0f);

                    if (initiator != null) {
                        initiator.sendMessage(Text.literal("A wedding ceremony has concluded at the Altar Stand!"), false);
                    }
                }
                active = null;
            }
        }

        @Override
        protected void finishRunning(ServerWorld world, VillagerEntity officiant, long time) {
            if (active != null) {
                if (world.getEntity(active.partnerA()) instanceof VillagerEntity va) {
                    va.getDataTracker().set(RelationshipComponent.CEREMONY_POSE, false);
                }
                if (world.getEntity(active.partnerB()) instanceof VillagerEntity vb) {
                    vb.getDataTracker().set(RelationshipComponent.CEREMONY_POSE, false);
                }
            }
            active = null;
            timer = 0;
        }

        @Override
        protected boolean shouldKeepRunning(ServerWorld world, VillagerEntity officiant, long time) {
            return active != null && timer < CEREMONY_DURATION_TICKS;
        }

        private void inviteGuests(ServerWorld world, BlockPos altarPos, UUID a, UUID b) {
            int minGuestStanding = VRConfig.get().standing.minStandingForWeddingGuest;
            List<VillagerEntity> guests = world.getEntitiesByClass(
                    VillagerEntity.class,
                    new Box(altarPos).expand(48.0),
                    v -> !v.getUuid().equals(a) && !v.getUuid().equals(b)
                            && RelationshipComponent.get(v).getStandingScore() >= minGuestStanding
            );
            guests.stream()
                    .limit(GUEST_SEATING_CAPACITY)
                    .forEach(g -> g.getNavigation().startMovingTo(altarPos.getX(), altarPos.getY(), altarPos.getZ(), 0.55));
        }
    }
}
