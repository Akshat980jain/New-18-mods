package com.yourname.villagerrelations;

import com.yourname.villagerrelations.command.VillagerRelationsCommand;
import com.yourname.villagerrelations.config.VRConfig;
import com.yourname.villagerrelations.item.GuideBookItem;
import com.yourname.villagerrelations.network.VRPayloads;
import com.yourname.villagerrelations.registry.MRRegistries;
import com.yourname.villagerrelations.structure.WeddingHallBlueprint;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;
import net.fabricmc.loader.api.FabricLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Main entrypoint for Villager Relations (villagerrelations-fabric-26_2).
 * Integrates softly with villagergender, golemfamily, and villagerbuilder when loaded.
 */
public class VillagerRelations implements ModInitializer {
    public static final String MOD_ID = "villagerrelations";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    public static boolean HAS_VILLAGER_GENDER;
    public static boolean HAS_GOLEM_FAMILY;
    public static boolean HAS_VILLAGER_BUILDER;
    public static boolean HAS_FESTIVAL_ORGANIZER;
    public static boolean HAS_TOWN_BANKER;
    public static boolean HAS_SIEGE_TINKER;

    @Override
    public void onInitialize() {
        VRConfig.load();

        FabricLoader loader = FabricLoader.getInstance();
        HAS_VILLAGER_GENDER = loader.isModLoaded("villagergender");
        HAS_GOLEM_FAMILY = loader.isModLoaded("golemfamily");
        HAS_VILLAGER_BUILDER = loader.isModLoaded("villagerbuilder");
        HAS_FESTIVAL_ORGANIZER = loader.isModLoaded("festivalorganizer");
        HAS_TOWN_BANKER = loader.isModLoaded("townbanker");
        HAS_SIEGE_TINKER = loader.isModLoaded("siegetinker");

        MRRegistries.registerAll();
        VRPayloads.register();
        WeddingHallBlueprint.registerIfPresent();

        CommandRegistrationCallback.EVENT.register((dispatcher, registryAccess, environment) ->
                VillagerRelationsCommand.register(dispatcher));

        // Give the 7-page in-game guide book once on first world join (Sec. 22)
        ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> {
            if (VRConfig.get().guideBook.giveOnFirstJoin) {
                GuideBookItem.giveOnce(handler.getPlayer());
            }
        });

        LOGGER.info("Villager Relations initialized (villagergender={}, golemfamily={}, villagerbuilder={})",
                HAS_VILLAGER_GENDER, HAS_GOLEM_FAMILY, HAS_VILLAGER_BUILDER);
    }
}
