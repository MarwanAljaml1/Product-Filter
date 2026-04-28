var MRLineProductFilter = (function () {
    "use strict";

    var CONFIG = {
        productField: "ctkyelo_product",
        sparePartField: "ctkyelo_sparepart",
        warehouseField: "ctkyelo_fromwarehouse",
        sparePartEntity: "ctkyelo_spareparts",
        sparePartItemAttr: "ctk_itemnumber",
        viewIdStrict:   "{A1111111-B222-C333-D444-555555555555}",
        viewIdItemOnly: "{A1111111-B222-C333-D444-666666666666}",
        viewIdEmpty:    "{A1111111-B222-C333-D444-777777777777}"
    };

    var cachedItemNumber = null;

    function onLoad(executionContext) {
        var formContext = executionContext.getFormContext();
        var productCtrl = formContext.getControl(CONFIG.productField);
        if (!productCtrl) return;

        preloadCriteria(formContext);

        formContext.getAttribute(CONFIG.sparePartField).addOnChange(preloadCriteria);
        formContext.getAttribute(CONFIG.warehouseField).addOnChange(preloadCriteria);

        productCtrl.addPreSearch(applyFilter);
    }

    function preloadCriteria(executionContext) {
        var formContext = executionContext.getFormContext
            ? executionContext.getFormContext()
            : executionContext;

        var sparePart = formContext.getAttribute(CONFIG.sparePartField).getValue();

        if (sparePart && sparePart.length > 0) {
            var id = sparePart[0].id.replace(/[{}]/g, "");
            Xrm.WebApi.retrieveRecord(
                CONFIG.sparePartEntity,
                id,
                "?$select=" + CONFIG.sparePartItemAttr
            ).then(function (result) {
                cachedItemNumber = result[CONFIG.sparePartItemAttr];
            }).catch(function () {
                cachedItemNumber = null;
            });
        } else {
            cachedItemNumber = null;
        }
    }

    function applyFilter(executionContext) {
        var formContext = executionContext.getFormContext();
        var productCtrl = formContext.getControl(CONFIG.productField);
        var warehouse = formContext.getAttribute(CONFIG.warehouseField).getValue();

        if (!cachedItemNumber) {
            applyEmptyView(productCtrl);
            return;
        }

        // Shared layout for BOTH views — identical 6 columns
        var sharedLayout =
            "<grid name='resultset' object='1024' jump='productnumber' select='1'>" +
                "<row name='result' id='productid'>" +
                    "<cell name='productnumber'       width='120' />" +
                    "<cell name='name'                width='150' />" +
                    "<cell name='msdyn_itemnumber'    width='120' />" +
                    "<cell name='ctk_productmodel'    width='120' />" +
                    "<cell name='description'         width='200' />" +
                    "<cell name='inv.msdyn_qtyonhand' width='120' />" +
                "</row>" +
            "</grid>";

        /* ===========================
           ITEM ONLY VIEW
           inner join with NO filters — ensures the column
           header "Quantity On Hand (Product)" resolves correctly
        ============================ */
        var fetchItemOnly =
            "<fetch mapping='logical'>" +
                "<entity name='product'>" +
                    "<attribute name='productid' />" +
                    "<attribute name='productnumber' />" +
                    "<attribute name='name' />" +
                    "<attribute name='msdyn_itemnumber' />" +
                    "<attribute name='ctk_productmodel' />" +
                    "<attribute name='description' />" +
                    "<filter>" +
                        "<condition attribute='msdyn_itemnumber' operator='eq' value='" + cachedItemNumber + "' />" +
                    "</filter>" +
                    "<link-entity name='msdyn_productinventory' from='msdyn_product' to='productid' link-type='inner' alias='inv'>" +
                        "<attribute name='msdyn_qtyonhand' />" +
                    "</link-entity>" +
                "</entity>" +
            "</fetch>";

        productCtrl.addCustomView(
            CONFIG.viewIdItemOnly,
            "product",
            "Product Lookup View",
            fetchItemOnly,
            sharedLayout,
            true
        );

        if (warehouse && warehouse.length > 0) {
            var warehouseId = warehouse[0].id.replace(/[{}]/g, "");

            /* ===========================
               STRICT VIEW (warehouse selected)
               inner join filtered by warehouse + qty > 0
            ============================ */
            var fetchStrict =
                "<fetch mapping='logical'>" +
                    "<entity name='product'>" +
                        "<attribute name='productid' />" +
                        "<attribute name='productnumber' />" +
                        "<attribute name='name' />" +
                        "<attribute name='msdyn_itemnumber' />" +
                        "<attribute name='ctk_productmodel' />" +
                        "<attribute name='description' />" +
                        "<filter>" +
                            "<condition attribute='msdyn_itemnumber' operator='eq' value='" + cachedItemNumber + "' />" +
                        "</filter>" +
                        "<link-entity name='msdyn_productinventory' from='msdyn_product' to='productid' link-type='inner' alias='inv'>" +
                            "<attribute name='msdyn_qtyonhand' />" +
                            "<filter>" +
                                "<condition attribute='msdyn_warehouse' operator='eq' value='" + warehouseId + "' />" +
                                "<condition attribute='msdyn_qtyonhand' operator='gt' value='0' />" +
                            "</filter>" +
                        "</link-entity>" +
                    "</entity>" +
                "</fetch>";

            productCtrl.addCustomView(
                CONFIG.viewIdStrict,
                "product",
                "Available On Hand Quantity",
                fetchStrict,
                sharedLayout,
                true
            );

            productCtrl.setDefaultView(CONFIG.viewIdStrict);
        } else {
            productCtrl.setDefaultView(CONFIG.viewIdItemOnly);
        }
    }

    function applyEmptyView(productCtrl) {
        productCtrl.addCustomView(
            CONFIG.viewIdEmpty,
            "product",
            "No Match Found",
            "<fetch><entity name='product'><filter><condition attribute='productid' operator='null'/></filter></entity></fetch>",
            "<grid name='resultset'><row name='result' id='productid'><cell name='name'/></row></grid>",
            true
        );
    }

    return { onLoad: onLoad };
})();

window.MRLineProductFilter = MRLineProductFilter;