package com.yourname.villagerrelations.registry;

import com.google.common.collect.ImmutableSet;
import com.yourname.villagerrelations.VillagerRelations;
import com.yourname.villagerrelations.block.*;
import com.yourname.villagerrelations.item.DivorceScrollItem;
import com.yourname.villagerrelations.item.GuideBookItem;
import com.yourname.villagerrelations.item.WeddingRingItem;
import com.yourname.villagerrelations.screen.GiftExchangeScreenHandler;
import com.yourname.villagerrelations.screen.OfficiantScreenHandler;
import com.yourname.villagerrelations.screen.RegistryBoardScreenHandler;
import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.fabricmc.fabric.api.object.builder.v1.world.poi.PointOfInterestHelper;
import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerType;
import net.minecraft.advancement.criterion.Criteria;
import net.minecraft.advancement.criterion.TickCriterion;
import net.minecraft.block.AbstractBlock;
import net.minecraft.block.Block;
import net.minecraft.block.Blocks;
import net.minecraft.block.entity.BlockEntityType;
import net.minecraft.item.BlockItem;
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroups;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.registry.RegistryKey;
import net.minecraft.registry.RegistryKeys;
import net.minecraft.screen.ScreenHandlerType;
import net.minecraft.sound.SoundEvent;
import net.minecraft.sound.SoundEvents;
import net.minecraft.util.DyeColor;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;
import net.minecraft.village.VillagerProfession;
import net.minecraft.world.poi.PointOfInterestType;

import java.util.EnumMap;
import java.util.Map;

/**
 * Centralized registries checklist matching Specification Sec. 18.
 */
public class MRRegistries {
    // --- Blocks ---
    public static Block ALTAR_STAND;
    public static Block CRADLE;
    public static Block REGISTRY_BOARD;
    public static final Map<DyeColor, Block> DOUBLE_BEDS = new EnumMap<>(DyeColor.class);

    // --- Block Entities ---
    public static BlockEntityType<AltarStandBlockEntity> ALTAR_STAND_BE;
    public static BlockEntityType<CradleBlockEntity> CRADLE_BE;
    public static BlockEntityType<RegistryBoardBlockEntity> REGISTRY_BOARD_BE;

    // --- POI & Profession (Sec. 4.1 & 4.2) ---
    public static RegistryKey<PointOfInterestType> ALTAR_STAND_POI_KEY =
            RegistryKey.of(RegistryKeys.POINT_OF_INTEREST_TYPE, id("altar_stand"));
    public static PointOfInterestType ALTAR_STAND_POI;
    public static VillagerProfession OFFICIANT;

    // --- Items (Sec. 18 & Sec. 22) ---
    public static Item WEDDING_RING_IRON;
    public static Item WEDDING_RING_GOLD;
    public static Item WEDDING_RING_DIAMOND;
    public static Item DIVORCE_SCROLL;
    public static Item GUIDE_BOOK;

    // --- Screen Handlers ---
    public static ScreenHandlerType<OfficiantScreenHandler> OFFICIANT_SCREEN_HANDLER;
    public static ScreenHandlerType<GiftExchangeScreenHandler> GIFT_EXCHANGE_SCREEN_HANDLER;
    public static ScreenHandlerType<RegistryBoardScreenHandler> REGISTRY_BOARD_SCREEN_HANDLER;

    // --- Sound Events ---
    public static final SoundEvent WEDDING_BELL_CHIME = registerSound("wedding_bell_chime");
    public static final SoundEvent MOURNING_WISP = registerSound("mourning_wisp");

    // --- Advancement Criteria ---
    public static TickCriterion FIRST_WEDDING_CRITERION;
    public static TickCriterion FIRST_CHILD_RAISED_CRITERION;
    public static TickCriterion MAYOR_ELECTED_CRITERION;

    public static Identifier id(String path) {
        return Identifier.of(VillagerRelations.MOD_ID, path);
    }

    public static void registerAll() {
        registerBlocks();
        registerBlockEntities();
        registerPoiAndProfession();
        registerItems();
        registerScreenHandlers();
        registerCriteria();
    }

    private static void registerBlocks() {
        ALTAR_STAND = registerBlock("altar_stand",
                new AltarStandBlock(AbstractBlock.Settings.copy(Blocks.LECTERN).luminance(s -> 4)));
        CRADLE = registerBlock("cradle",
                new CradleBlock(AbstractBlock.Settings.copy(Blocks.OAK_PLANKS).nonOpaque()));
        REGISTRY_BOARD = registerBlock("registry_board",
                new RegistryBoardBlock(AbstractBlock.Settings.copy(Blocks.LECTERN).luminance(s -> 3)));

        for (DyeColor color : DyeColor.values()) {
            String name = color.getName() + "_double_bed";
            Block bed = registerBlock(name,
                    new DoubleBedBlock(color, AbstractBlock.Settings.copy(Blocks.WHITE_BED)));
            DOUBLE_BEDS.put(color, bed);
        }
    }

    private static Block registerBlock(String name, Block block) {
        Identifier blockId = id(name);
        Registry.register(Registries.BLOCK, blockId, block);
        Registry.register(Registries.ITEM, blockId, new BlockItem(block, new Item.Settings()));
        return block;
    }

    private static void registerBlockEntities() {
        ALTAR_STAND_BE = Registry.register(
                Registries.BLOCK_ENTITY_TYPE, id("altar_stand"),
                BlockEntityType.Builder.create(AltarStandBlockEntity::new, ALTAR_STAND).build()
        );
        CRADLE_BE = Registry.register(
                Registries.BLOCK_ENTITY_TYPE, id("cradle"),
                BlockEntityType.Builder.create(CradleBlockEntity::new, CRADLE).build()
        );
        REGISTRY_BOARD_BE = Registry.register(
                Registries.BLOCK_ENTITY_TYPE, id("registry_board"),
                BlockEntityType.Builder.create(RegistryBoardBlockEntity::new, REGISTRY_BOARD).build()
        );
    }

    private static void registerPoiAndProfession() {
        ALTAR_STAND_POI = PointOfInterestHelper.register(id("altar_stand"), 1, 48, ALTAR_STAND);
        OFFICIANT = Registry.register(
                Registries.VILLAGER_PROFESSION,
                id("officiant"),
                new VillagerProfession(
                        "officiant",
                        entry -> entry.matchesKey(ALTAR_STAND_POI_KEY),
                        entry -> entry.matchesKey(ALTAR_STAND_POI_KEY),
                        ImmutableSet.of(),
                        ImmutableSet.of(),
                        SoundEvents.ENTITY_VILLAGER_WORK_CLERIC
                )
        );
    }

    private static void registerItems() {
        WEDDING_RING_IRON = Registry.register(Registries.ITEM, id("wedding_ring_iron"),
                new WeddingRingItem(new Item.Settings().maxCount(1), "Iron", 0));
        WEDDING_RING_GOLD = Registry.register(Registries.ITEM, id("wedding_ring_gold"),
                new WeddingRingItem(new Item.Settings().maxCount(1), "Gold", 2));
        WEDDING_RING_DIAMOND = Registry.register(Registries.ITEM, id("wedding_ring_diamond"),
                new WeddingRingItem(new Item.Settings().maxCount(1), "Diamond", 5));
        DIVORCE_SCROLL = Registry.register(Registries.ITEM, id("divorce_scroll"),
                new DivorceScrollItem(new Item.Settings().maxCount(1)));
        GUIDE_BOOK = Registry.register(Registries.ITEM, id("guide_book"),
                new GuideBookItem(new Item.Settings().maxCount(1)));

        ItemGroupEvents.modifyEntriesEvent(ItemGroups.FUNCTIONAL).register(entries -> {
            entries.add(ALTAR_STAND);
            entries.add(CRADLE);
            entries.add(REGISTRY_BOARD);
            entries.add(DOUBLE_BEDS.get(DyeColor.RED));
            entries.add(WEDDING_RING_IRON);
            entries.add(WEDDING_RING_GOLD);
            entries.add(WEDDING_RING_DIAMOND);
            entries.add(DIVORCE_SCROLL);
            entries.add(GUIDE_BOOK);
        });
    }

    private static void registerScreenHandlers() {
        OFFICIANT_SCREEN_HANDLER = Registry.register(
                Registries.SCREEN_HANDLER, id("officiant"),
                new ExtendedScreenHandlerType<>(OfficiantScreenHandler::new, BlockPos.PACKET_CODEC)
        );
        GIFT_EXCHANGE_SCREEN_HANDLER = Registry.register(
                Registries.SCREEN_HANDLER, id("gift_exchange"),
                new ExtendedScreenHandlerType<>(GiftExchangeScreenHandler::new, BlockPos.PACKET_CODEC)
        );
        REGISTRY_BOARD_SCREEN_HANDLER = Registry.register(
                Registries.SCREEN_HANDLER, id("registry_board"),
                new ExtendedScreenHandlerType<>(RegistryBoardScreenHandler::new, BlockPos.PACKET_CODEC)
        );
    }

    private static SoundEvent registerSound(String name) {
        Identifier soundId = id(name);
        return Registry.register(Registries.SOUND_EVENT, soundId, SoundEvent.of(soundId));
    }

    private static void registerCriteria() {
        FIRST_WEDDING_CRITERION = Criteria.register(id("first_wedding").toString(), new TickCriterion());
        FIRST_CHILD_RAISED_CRITERION = Criteria.register(id("first_child_raised").toString(), new TickCriterion());
        MAYOR_ELECTED_CRITERION = Criteria.register(id("village_mayor_elected").toString(), new TickCriterion());
    }
}
