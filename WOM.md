# WOM algorithm scope (v2.40.1)

Only the selected EMACS WOM algorithm uses the WOM background setting. March C− remains 10N, dIRF March 14N, March CM 7N, and Custom search uses its actual sequence without an automatic WOM suffix. Previously expanded Custom candidates use their preserved baseElements in the builder; the archived saved candidate is not overwritten. Search uses searchMarch, not searchWom.

The optional engine wordMarch/searchWom APIs remain available for explicit experiments; the UI does not invoke their automatic conversion. All sequences may be inspected for inter-word and intra-word coverage without changing any operations. Existing source corrections and separate scope rules remain as documented below.

## Historical v2.40.0 expansion notes (no longer the default workflow)

# Word-oriented March execution

The default workflow converts every selected core March into a word-oriented test. Every operation accesses a full memory word; generated Verilog drives every data bit and uses the complete write mask.

For a word width W, the tool uses ceil(log2 W) groups of backgrounds, with 0/1 block sizes 1, 2, 4, ... . Every pair of distinct bit indexes differs in at least one group. This property concerns backgrounds; it does not imply 100% detection of every coupling model.

An ordinary core is followed by a 13N intra-word pattern phase for each group. A nonuniform final core background requires an additional initialization write. The start polarity of each phase matches the previous final word. Core operations and element boundaries are preserved. At W=32, March C− becomes 10+65=75N, dIRF March becomes 14+65=79N, March CM becomes 7+65=72N, and the verified Custom 18N becomes 18+65=83N. These are tool-derived extensions, not published names or published complexities.

EMACS WOM is treated separately: its first six elements cost 13N, followed by a 13N background phase per group. Thus the corrected 2-bit sequence is 26N and the 32-bit extension is 78N. Users can select the 2-bit-periodic mode or the archived v2.39 core for historical comparisons. All reported N values count the actual emitted operations per word, including added backgrounds.

## Source and inconsistencies

I. Yoon, A. Chintaluri, A. Raychowdhury, “EMACS: Efficient MBIST Architecture for Test and Characterization of STT-MRAM Arrays,” ITC 2016, §III-D, p. 3. DOI: https://doi.org/10.1109/TEST.2016.7805834

The compact expression and the individually numbered list disagree on the direction of M2. The executable minimum-correction variant uses the individually numbered M2 (up). Both printed lists have M8=(r01,w10,r10), although M7 ends in 10. The tool changes only M8's first expected read to r10, retains the same-value w10, and passes a fault-free read consistency check. This is an explicit implementation choice, not an author-confirmed erratum. The unmodified expression is retained in the source notes and diagnosed as inconsistent; it is not directly emitted as an executable test.

## Coverage scope

The normal coverage chart retains the selected memory profile's address relations. A separate report evaluates the selected built-in coupling models over all directed bit pairs in the same word, including nonadjacent pairs. It does not replace the inter-word denominator or combine the two scopes into a larger coverage percentage. Explicit custom RAMSES descriptors retain their SPT relations and are not silently rewritten.

Intra-word instances in different addresses have identical traces for these address-independent backgrounds. The simulator evaluates a representative address for each ordered bit pair, multiplies exact counts by depth, and preserves a valid first-address witness. This is equivalent to exhaustive address enumeration; tests compare it against explicit enumeration.

Search first uses the existing descriptor-guided heuristic to choose a core within the remaining N budget, then performs the common WOM conversion and full-geometry verification. It is not an exhaustive word-oriented search and does not prove global optimality. Search progress labels core estimates separately from final WOM verification. Intra-word results are supplemental model analysis and are not silently included in an inter-word coverage target.

Regenerate the RTL if DATA_WIDTH increases: background groups are selected for the configured word width. This digital workflow does not implement EMACS weak-current retention characterization, analog circuits, MTJ physics, or stochastic occurrence models.
