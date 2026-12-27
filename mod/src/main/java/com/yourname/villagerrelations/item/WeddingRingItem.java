package com.yourname.villagerrelations.item;

import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.item.tooltip.TooltipType;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

import java.util.List;

public class WeddingRingItem extends Item {
    private final String tierName;
    private final int standingBonus;

    public WeddingRingItem(Settings settings, String tierName, int standingBonus) {
        super(settings);
        this.tierName = tierName;
        this.standingBonus = standingBonus;
    }

    public String getTierName() { return tierName; }
    public int getStandingBonus() { return standingBonus; }

    @Override
    public void appendTooltip(ItemStack stack, TooltipContext context, List<Text> tooltip, TooltipType type) {
        tooltip.add(Text.literal(tierName + " ceremony ring").formatted(Formatting.GRAY));
        if (standingBonus > 0) {
            tooltip.add(Text.literal("+" + standingBonus + " bonus standing").formatted(Formatting.GOLD));
        }
    }
}
