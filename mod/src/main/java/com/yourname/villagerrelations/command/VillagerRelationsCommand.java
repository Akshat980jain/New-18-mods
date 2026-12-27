package com.yourname.villagerrelations.command;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.IntegerArgumentType;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.data.RelationshipComponent;
import com.yourname.villagerrelations.data.StandingLedger;
import net.minecraft.command.argument.EntityArgumentType;
import net.minecraft.entity.Entity;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.server.command.ServerCommandSource;
import net.minecraft.text.Text;
import net.minecraft.util.math.Box;

import java.util.List;
import java.util.UUID;

import static net.minecraft.server.command.CommandManager.argument;
import static net.minecraft.server.command.CommandManager.literal;

/**
 * Full /vrelations command suite matching Specification Sec. 15.
 */
public class VillagerRelationsCommand {
    public static void register(CommandDispatcher<ServerCommandSource> dispatcher) {
        dispatcher.register(literal("vrelations")
                .then(literal("info")
                        .then(argument("target", EntityArgumentType.entity())
                                .executes(ctx -> info(ctx.getSource(), EntityArgumentType.getEntity(ctx, "target")))))
                .then(literal("setaffection")
                        .requires(src -> src.hasPermissionLevel(2))
                        .then(argument("uuid1", StringArgumentType.word())
                                .then(argument("uuid2", StringArgumentType.word())
                                        .then(argument("value", IntegerArgumentType.integer(0, 100))
                                                .executes(ctx -> setAffection(
                                                        ctx.getSource(),
                                                        StringArgumentType.getString(ctx, "uuid1"),
                                                        StringArgumentType.getString(ctx, "uuid2"),
                                                        IntegerArgumentType.getInteger(ctx, "value")))))))
                .then(literal("marry")
                        .requires(src -> src.hasPermissionLevel(2))
                        .then(argument("uuid1", StringArgumentType.word())
                                .then(argument("uuid2", StringArgumentType.word())
                                        .executes(ctx -> marry(
                                                ctx.getSource(),
                                                StringArgumentType.getString(ctx, "uuid1"),
                                                StringArgumentType.getString(ctx, "uuid2"))))))
                .then(literal("divorce")
                        .requires(src -> src.hasPermissionLevel(2))
                        .then(argument("uuid1", StringArgumentType.word())
                                .then(argument("uuid2", StringArgumentType.word())
                                        .executes(ctx -> divorce(
                                                ctx.getSource(),
                                                StringArgumentType.getString(ctx, "uuid1"),
                                                StringArgumentType.getString(ctx, "uuid2"))))))
                .then(literal("standing")
                        .requires(src -> src.hasPermissionLevel(2))
                        .then(argument("uuid", StringArgumentType.word())
                                .then(argument("delta", IntegerArgumentType.integer(-1000, 1000))
                                        .then(argument("reason", StringArgumentType.greedyString())
                                                .executes(ctx -> adjustStanding(
                                                        ctx.getSource(),
                                                        StringArgumentType.getString(ctx, "uuid"),
                                                        IntegerArgumentType.getInteger(ctx, "delta"),
                                                        StringArgumentType.getString(ctx, "reason")))))))
                .then(literal("election")
                        .requires(src -> src.hasPermissionLevel(2))
                        .then(literal("start")
                                .then(argument("villageId", StringArgumentType.word())
                                        .executes(ctx -> startElection(
                                                ctx.getSource(),
                                                StringArgumentType.getString(ctx, "villageId"))))))
                .then(literal("reload")
                        .requires(src -> src.hasPermissionLevel(2))
                        .executes(ctx -> {
                            VRConfig.load();
                            ctx.getSource().sendFeedback(() -> Text.literal("Reloaded villagerrelations.json"), true);
                            return 1;
                        }))
        );
    }

    private static int info(ServerCommandSource src, Entity entity) {
        if (!(entity instanceof VillagerEntity v)) {
            src.sendError(Text.literal("Target must be a villager."));
            return 0;
        }
        RelationshipComponent rc = RelationshipComponent.get(v);
        src.sendFeedback(() -> Text.literal(
                "State=" + rc.getState().getLabel()
                        + ", Affection=" + rc.getAffection()
                        + ", Spouse=" + (rc.getSpouseUuid() == null ? "none" : rc.getSpouseUuid())
                        + ", Standing=" + rc.getStandingScore()
                        + ", Elder=" + rc.isElder()
                        + ", Mayor=" + rc.isMayor()
        ), false);
        return 1;
    }

    private static int setAffection(ServerCommandSource src, String id1, String id2, int value) {
        VillagerEntity a = findVillager(src, id1);
        VillagerEntity b = findVillager(src, id2);
        if (a == null || b == null) {
            src.sendError(Text.literal("Could not locate both villagers."));
            return 0;
        }
        RelationshipComponent.get(a).setAffection(value);
        RelationshipComponent.get(b).setAffection(value);
        RelationshipComponent.get(a).syncToTracker(a);
        RelationshipComponent.get(b).syncToTracker(b);
        src.sendFeedback(() -> Text.literal("Set affection to " + value), true);
        return 1;
    }

    private static int marry(ServerCommandSource src, String id1, String id2) {
        VillagerEntity a = findVillager(src, id1);
        VillagerEntity b = findVillager(src, id2);
        if (a == null || b == null) {
            src.sendError(Text.literal("Could not locate both villagers."));
            return 0;
        }
        long day = src.getWorld().getTimeOfDay() / 24000L;
        RelationshipComponent.marry(a, b, day, 0, src.getPlayer());
        src.sendFeedback(() -> Text.literal("Villagers are now married."), true);
        return 1;
    }

    private static int divorce(ServerCommandSource src, String id1, String id2) {
        VillagerEntity a = findVillager(src, id1);
        VillagerEntity b = findVillager(src, id2);
        if (a == null || b == null) {
            src.sendError(Text.literal("Could not locate both villagers."));
            return 0;
        }
        long day = src.getWorld().getTimeOfDay() / 24000L;
        RelationshipComponent.divorce(a, b, day, "Command");
        src.sendFeedback(() -> Text.literal("Villagers divorced. Parent/child links preserved."), true);
        return 1;
    }

    private static int adjustStanding(ServerCommandSource src, String id, int delta, String reason) {
        VillagerEntity v = findVillager(src, id);
        if (v == null) {
            src.sendError(Text.literal("Could not locate villager."));
            return 0;
        }
        long day = src.getWorld().getTimeOfDay() / 24000L;
        RelationshipComponent.get(v).adjustStanding(delta, reason, day);
        RelationshipComponent.get(v).syncToTracker(v);
        src.sendFeedback(() -> Text.literal("Adjusted standing by " + delta + " (" + reason + ")"), true);
        return 1;
    }

    private static int startElection(ServerCommandSource src, String villageId) {
        List<VillagerEntity> villagers = src.getWorld().getEntitiesByClass(
                VillagerEntity.class,
                Box.of(src.getPosition(), 96, 32, 96),
                v -> true
        );
        StandingLedger ledger = StandingLedger.forVillage(src.getWorld(), net.minecraft.util.math.BlockPos.ofFloored(src.getPosition()));
        boolean started = ledger.startElection(villagers);
        if (started) {
            src.sendFeedback(() -> Text.literal("Election started for " + villageId), true);
            return 1;
        }
        src.sendError(Text.literal("Cannot start election (cooldown active or no eligible candidates)."));
        return 0;
    }

    private static VillagerEntity findVillager(ServerCommandSource src, String rawUuid) {
        try {
            UUID uuid = UUID.fromString(rawUuid);
            Entity e = src.getWorld().getEntity(uuid);
            return e instanceof VillagerEntity v ? v : null;
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
