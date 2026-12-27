package com.yourname.villagerrelations.item;

import com.yourname.villagerrelations.registry.MRRegistries;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.WrittenBookContentComponent;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.RawFilteredPair;
import net.minecraft.text.Text;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * 7-page in-game Guide Book given once on first world join (Specification Sec. 22.1).
 */
public class GuideBookItem extends Item {
    private static final Set<UUID> RECEIVED_PLAYERS = new HashSet<>();

    public GuideBookItem(Settings settings) {
        super(settings);
    }

    public static void giveOnce(ServerPlayerEntity player) {
        if (RECEIVED_PLAYERS.add(player.getUuid())) {
            ItemStack book = createGuideBookStack();
            player.getInventory().offerOrDrop(book);
            player.sendMessage(Text.literal("Received the Villager Relations Guide Book."), false);
        }
    }

    public static ItemStack createGuideBookStack() {
        ItemStack stack = new ItemStack(Items.WRITTEN_BOOK);
        List<RawFilteredPair<Text>> pages = List.of(
                page("Villager Relations\n\nAdds Officiants, courtship gifts, ceremonies, divorce, double beds, nursery cradles, village standing, elections, and mourning.\n\nIntegrates softly with Gender, Golem Family, and Builder mods."),
                page("Status Icon Key\n\n(none) = Single\n\u2661 pink = Courting\n\u2661\u25CB gold = Engaged\n\u2665 red = Married\n\uD83D\uDC94 gray = Widowed\n\nToggle icons or sneak-tooltip in config."),
                page("Courtship & Gifts\n\nRight-click a Single or Courting villager with:\n- Emerald: +5\n- Poppy: +8\n- Cake: +15\n- Enchanted Book: +20\n- Netherite Scrap: +30\n\n60 = Courting\n85 = Proposal Ready"),
                page("Holding a Wedding\n\n1. Craft an Altar Stand.\n2. Let a villager claim the Officiant profession.\n3. Right-click the Officiant or Altar Stand.\n4. Pick an Engaged couple, schedule time, and choose an Iron, Gold, or Diamond ring."),
                page("Family Homes\n\nA Family Home requires:\n- 1 Double Bed\n- 1 Nursery Cradle\nwithin an 8x8x4 box.\n\nMarried couples sleep together and newborns anchor directly inside the Cradle."),
                page("Standing & Elections\n\nWork: +1/day\nMarriage: +10\nDivorce: -5\nChild Raised: +15\nIdle 3+ days: -1/day\n\nOldest eligible resident becomes Elder. Call Mayor Elections from the Registry Board."),
                page("Operator Commands\n\n/vrelations info <target>\n/vrelations setaffection <a> <b> <0-100>\n/vrelations marry <a> <b>\n/vrelations divorce <a> <b>\n/vrelations standing <id> <delta> <reason>\n/vrelations election start <villageId>\n/vrelations reload")
        );
        stack.set(DataComponentTypes.WRITTEN_BOOK_CONTENT, new WrittenBookContentComponent(
                RawFilteredPair.of("Villager Relations Guide"),
                "Village Registry",
                0,
                pages,
                true
        ));
        return stack;
    }

    private static RawFilteredPair<Text> page(String text) {
        return RawFilteredPair.of(Text.literal(text));
    }
}
