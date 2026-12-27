package com.yourname.villagerrelations.network;

import com.yourname.villagerrelations.VillagerRelations;
import com.yourname.villagerrelations.data.RelationshipComponent;
import com.yourname.villagerrelations.data.StandingLedger;
import com.yourname.villagerrelations.profession.OfficiantBrain;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.Identifier;
import net.minecraft.util.Uuids;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;

import java.util.List;
import java.util.UUID;

/**
 * Server-authoritative C2S payloads for proposal, ceremony scheduling, divorce, elections, and decrees.
 */
public class VRPayloads {
    public record ProposePayload(UUID villagerA, UUID villagerB) implements CustomPayload {
        public static final Id<ProposePayload> ID = new Id<>(Identifier.of(VillagerRelations.MOD_ID, "propose"));
        public static final PacketCodec<RegistryByteBuf, ProposePayload> CODEC = PacketCodec.tuple(
                Uuids.PACKET_CODEC, ProposePayload::villagerA,
                Uuids.PACKET_CODEC, ProposePayload::villagerB,
                ProposePayload::new
        );
        @Override public Id<? extends CustomPayload> getId() { return ID; }
    }

    public record ScheduleCeremonyPayload(UUID villagerA, UUID villagerB, BlockPos altarPos,
                                          int scheduleSlot, int ringTier) implements CustomPayload {
        public static final Id<ScheduleCeremonyPayload> ID =
                new Id<>(Identifier.of(VillagerRelations.MOD_ID, "schedule_ceremony"));
        public static final PacketCodec<RegistryByteBuf, ScheduleCeremonyPayload> CODEC = PacketCodec.tuple(
                Uuids.PACKET_CODEC, ScheduleCeremonyPayload::villagerA,
                Uuids.PACKET_CODEC, ScheduleCeremonyPayload::villagerB,
                BlockPos.PACKET_CODEC, ScheduleCeremonyPayload::altarPos,
                PacketCodecs.INTEGER, ScheduleCeremonyPayload::scheduleSlot,
                PacketCodecs.INTEGER, ScheduleCeremonyPayload::ringTier,
                ScheduleCeremonyPayload::new
        );
        @Override public Id<? extends CustomPayload> getId() { return ID; }
    }

    public record DivorceConfirmPayload(UUID villagerA, UUID villagerB, String reason) implements CustomPayload {
        public static final Id<DivorceConfirmPayload> ID =
                new Id<>(Identifier.of(VillagerRelations.MOD_ID, "divorce_confirm"));
        public static final PacketCodec<RegistryByteBuf, DivorceConfirmPayload> CODEC = PacketCodec.tuple(
                Uuids.PACKET_CODEC, DivorceConfirmPayload::villagerA,
                Uuids.PACKET_CODEC, DivorceConfirmPayload::villagerB,
                PacketCodecs.STRING, DivorceConfirmPayload::reason,
                DivorceConfirmPayload::new
        );
        @Override public Id<? extends CustomPayload> getId() { return ID; }
    }

    public record CallElectionPayload(BlockPos boardPos) implements CustomPayload {
        public static final Id<CallElectionPayload> ID =
                new Id<>(Identifier.of(VillagerRelations.MOD_ID, "call_election"));
        public static final PacketCodec<RegistryByteBuf, CallElectionPayload> CODEC = PacketCodec.tuple(
                BlockPos.PACKET_CODEC, CallElectionPayload::boardPos,
                CallElectionPayload::new
        );
        @Override public Id<? extends CustomPayload> getId() { return ID; }
    }

    public static void register() {
        PayloadTypeRegistry.playC2S().register(ProposePayload.ID, ProposePayload.CODEC);
        PayloadTypeRegistry.playC2S().register(ScheduleCeremonyPayload.ID, ScheduleCeremonyPayload.CODEC);
        PayloadTypeRegistry.playC2S().register(DivorceConfirmPayload.ID, DivorceConfirmPayload.CODEC);
        PayloadTypeRegistry.playC2S().register(CallElectionPayload.ID, CallElectionPayload.CODEC);

        ServerPlayNetworking.registerGlobalReceiver(ProposePayload.ID, (payload, ctx) -> ctx.server().execute(() -> {
            ServerWorld world = ctx.player().getServerWorld();
            if (world.getEntity(payload.villagerA()) instanceof VillagerEntity a
                    && world.getEntity(payload.villagerB()) instanceof VillagerEntity b) {
                RelationshipComponent.get(a).tryPropose(a, b);
            }
        }));

        ServerPlayNetworking.registerGlobalReceiver(ScheduleCeremonyPayload.ID, (payload, ctx) -> ctx.server().execute(() -> {
            int ringBonus = switch (payload.ringTier()) {
                case 2 -> 5; // Diamond
                case 1 -> 2; // Gold
                default -> 0; // Iron
            };
            OfficiantBrain.queueCeremony(payload.villagerA(), payload.villagerB(),
                    payload.altarPos(), ringBonus, ctx.player().getUuid());
        }));

        ServerPlayNetworking.registerGlobalReceiver(DivorceConfirmPayload.ID, (payload, ctx) -> ctx.server().execute(() -> {
            ServerWorld world = ctx.player().getServerWorld();
            if (world.getEntity(payload.villagerA()) instanceof VillagerEntity a
                    && world.getEntity(payload.villagerB()) instanceof VillagerEntity b) {
                RelationshipComponent.divorce(a, b, world.getTimeOfDay() / 24000L, payload.reason());
            }
        }));

        ServerPlayNetworking.registerGlobalReceiver(CallElectionPayload.ID, (payload, ctx) -> ctx.server().execute(() -> {
            ServerWorld world = ctx.player().getServerWorld();
            List<VillagerEntity> villagers = world.getEntitiesByClass(
                    VillagerEntity.class,
                    new Box(payload.boardPos()).expand(48.0),
                    v -> true
            );
            StandingLedger ledger = StandingLedger.forVillage(world, payload.boardPos());
            ledger.startElection(villagers);
        }));
    }
}
